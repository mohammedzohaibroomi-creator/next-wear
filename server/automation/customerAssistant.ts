import { GoogleGenAI } from '@google/genai';
import { getAutomationEnv, maskPhone } from './config.js';
import { dbAll, dbGet, dbRun, getLocalOrdersSummary, getLocalProductsSummary, logAiActivity } from './db.js';
import { fetchShopifyOrders } from './shopifyClient.js';
import { sendMetaWhatsAppPayload } from './whatsappClient.js';

export interface CustomerMessage {
  role: 'customer' | 'assistant' | 'human_agent';
  text: string;
  at: string;
  metaMessageId?: string | null;
}

export interface WhatsAppConversationRow {
  customer_phone: string;
  customer_name: string;
  opted_in: number;
  human_takeover: number;
  escalated: number;
  escalation_reason: string | null;
  last_customer_message_at: string | null;
  transcript_json: string;
  updated_at: string;
}

function isWithin24HourWindow(lastCustomerMsgIso: string | null): boolean {
  if (!lastCustomerMsgIso) return false;
  const ts = new Date(lastCustomerMsgIso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 24 * 60 * 60 * 1000;
}

export async function listWhatsAppConversations() {
  return dbAll<WhatsAppConversationRow>(
    `SELECT * FROM whatsapp_conversations ORDER BY updated_at DESC LIMIT 50`
  );
}

export async function setHumanTakeover(customerPhone: string, enabled: boolean) {
  await dbRun(
    `UPDATE whatsapp_conversations SET human_takeover = $1, escalated = $2, updated_at = NOW() WHERE customer_phone = $3`,
    [enabled ? 1 : 0, enabled ? 1 : 0, customerPhone]
  );
  await logAiActivity({
    actor: 'admin_operator',
    action: enabled ? 'whatsapp_human_takeover_enabled' : 'whatsapp_human_takeover_released',
    status: 'success',
    summary: `${enabled ? 'Enabled' : 'Released'} human takeover for ${maskPhone(customerPhone)}.`,
  });
}

export async function sendManualOrTemplateSupportMessage(params: {
  customerPhone: string;
  text: string;
  useConfirmTemplate?: boolean;
  templateVariables?: string[];
}) {
  const conv = await dbGet<WhatsAppConversationRow>(
    `SELECT * FROM whatsapp_conversations WHERE customer_phone = $1`,
    [params.customerPhone]
  );

  if (conv && !conv.opted_in) {
    throw new Error('Customer has not opted in to WhatsApp messages.');
  }

  const env = getAutomationEnv();
  const inWindow = conv ? isWithin24HourWindow(conv.last_customer_message_at) : false;

  if (!inWindow && !params.useConfirmTemplate) {
    if (!env.whatsappConfirmTemplateName) {
      throw new Error(
        'Customer 24-hour WhatsApp session window is closed and WHATSAPP_CONFIRM_TEMPLATE_NAME is not configured. Meta policies require an approved template outside the 24h window.'
      );
    }
  }

  const sendRes = await sendMetaWhatsAppPayload({
    toPhone: params.customerPhone,
    bodyText: params.text,
    templateName: !inWindow || params.useConfirmTemplate ? env.whatsappConfirmTemplateName || undefined : undefined,
    templateLang: env.whatsappOrderTemplateLang,
    templateVariables: params.templateVariables,
  });

  if (!sendRes.ok) {
    throw new Error(sendRes.errorMessage || 'WhatsApp support message failed.');
  }

  const transcript = conv ? (JSON.parse(conv.transcript_json || '[]') as CustomerMessage[]) : [];
  transcript.push({
    role: 'human_agent',
    text: params.text,
    at: new Date().toISOString(),
    metaMessageId: sendRes.metaMessageId,
  });

  if (conv) {
    await dbRun(
      `UPDATE whatsapp_conversations SET transcript_json = $1, updated_at = NOW() WHERE customer_phone = $2`,
      [JSON.stringify(transcript.slice(-50)), params.customerPhone]
    );
  }
  return sendRes;
}

async function lookupGenuineOrderStatus(queryText: string) {
  const match = queryText.match(/(NW-\d{4}-\d+|#\d{3,10}|\b\d{4,10}\b)/i);
  const needle = match ? match[1] : null;
  if (!needle) return null;

  const localOrders = getLocalOrdersSummary() as Array<Record<string, unknown>>;
  const localHit = localOrders.find(
    (o) =>
      String(o.order_number || '').toLowerCase() === needle.toLowerCase() ||
      String(o.order_number || '').includes(needle.replace('#', ''))
  );
  if (localHit) {
    const events = JSON.parse(String(localHit.tracking_events_json || '[]')) as Array<{
      status: string;
      time: string;
      note: string;
    }>;
    return {
      source: 'nextwear_store',
      orderNumber: String(localHit.order_number),
      status: String(localHit.order_status),
      paymentStatus: String(localHit.payment_status),
      totalInr: Number(localHit.total_inr),
      latestUpdate: events[events.length - 1] || null,
    };
  }

  try {
    const shopOrders = await fetchShopifyOrders(10, `name:${needle.replace('#', '')}`);
    const shopHit = shopOrders[0];
    if (shopHit) {
      const tracking = shopHit.fulfillments?.[0]?.trackingInfo?.[0] || null;
      return {
        source: 'shopify',
        orderNumber: shopHit.name,
        status: shopHit.displayFulfillmentStatus,
        paymentStatus: shopHit.displayFinancialStatus,
        total: `${shopHit.totalPriceSet.shopMoney.amount} ${shopHit.totalPriceSet.shopMoney.currencyCode}`,
        tracking,
      };
    }
  } catch {
    // Shopify unconfigured or query failed; return null cleanly without fabricating tracking
  }
  return null;
}

export async function handleIncomingCustomerWhatsApp(params: {
  fromPhone: string;
  customerName: string;
  messageText: string;
}) {
  const nowIso = new Date().toISOString();
  const existing = await dbGet<WhatsAppConversationRow>(
    `SELECT * FROM whatsapp_conversations WHERE customer_phone = $1`,
    [params.fromPhone]
  );

  const lower = params.messageText.trim().toLowerCase();
  const isOptOut = /^(stop|unsubscribe|opt out|optout)$/i.test(lower);
  const isEscalation = /(complaint|refund|damaged|defective|wrong item|human|manager|agent|angry|fraud)/i.test(lower);

  const transcript = existing ? (JSON.parse(existing.transcript_json || '[]') as CustomerMessage[]) : [];
  transcript.push({ role: 'customer', text: params.messageText, at: nowIso });

  const optedIn = isOptOut ? 0 : 1; // Customer initiating WhatsApp conversation grants active session opt-in unless STOP
  const escalated = existing?.escalated || isEscalation ? 1 : 0;
  const humanTakeover = existing?.human_takeover || isEscalation ? 1 : 0;
  const escalationReason = isEscalation
    ? `Customer requested assistance/escalation: "${params.messageText.slice(0, 120)}"`
    : existing?.escalation_reason || null;

  if (existing) {
    await dbRun(
      `UPDATE whatsapp_conversations
       SET customer_name = $1, opted_in = $2, human_takeover = $3, escalated = $4, escalation_reason = $5, last_customer_message_at = $6, transcript_json = $7, updated_at = NOW()
       WHERE customer_phone = $8`,
      [
        params.customerName || existing.customer_name,
        optedIn,
        humanTakeover,
        escalated,
        escalationReason,
        nowIso,
        JSON.stringify(transcript.slice(-50)),
        params.fromPhone,
      ]
    );
  } else {
    await dbRun(
      `INSERT INTO whatsapp_conversations (customer_phone, customer_name, opted_in, human_takeover, escalated, escalation_reason, last_customer_message_at, transcript_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        params.fromPhone,
        params.customerName || '',
        optedIn,
        humanTakeover,
        escalated,
        escalationReason,
        nowIso,
        JSON.stringify(transcript.slice(-50)),
      ]
    );
  }

  if (isOptOut) {
    await logAiActivity({
      actor: 'whatsapp_assistant',
      action: 'customer_opted_out',
      status: 'success',
      summary: `Customer ${maskPhone(params.fromPhone)} opted out of WhatsApp messages.`,
    });
    return { action: 'opted_out' };
  }

  if (humanTakeover) {
    await logAiActivity({
      actor: 'whatsapp_assistant',
      action: isEscalation ? 'customer_escalated' : 'awaiting_human_agent',
      status: 'pending_confirmation',
      summary: `Thread for ${maskPhone(params.fromPhone)} routed to human support.`,
      details: { reason: escalationReason },
    });
    if (isEscalation) {
      const ack =
        'Thank you for letting us know. We have escalated your concern to a senior NEXTWEAR support specialist who will reply directly here shortly.';
      await sendMetaWhatsAppPayload({ toPhone: params.fromPhone, bodyText: ack });
    }
    return { action: 'human_takeover', escalated: true };
  }

  // Grounded reply using real catalog, genuine order/tracking lookup, and Gemini when configured
  const orderInfo = await lookupGenuineOrderStatus(params.messageText);
  const products = getLocalProductsSummary().slice(0, 12);
  const env = getAutomationEnv();

  let replyText = '';
  if (env.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const res = await ai.models.generateContent({
        model: env.geminiModel,
        contents: [
          `You are NEXTWEAR's WhatsApp Customer Support Assistant. Be concise, polite, accurate, and NEVER invent tracking numbers, inventory quantities, or delivery dates not present in the facts below.`,
          `Facts:`,
          `- Shipping: Express India shipping; free above ₹4999, ₹199 otherwise. Cash on Delivery (COD) supported across serviceable PINs.`,
          `- Returns: 14-day unworn exchange/return with original tags.`,
          `- Genuine order lookup result: ${orderInfo ? JSON.stringify(orderInfo) : 'No matching order ID in message.'}`,
          `- Active product catalog snippet: ${JSON.stringify(products)}`,
          `Customer message: "${params.messageText}"`,
        ].join('\n'),
      });
      replyText = (res.text || '').trim();
    } catch {
      replyText = '';
    }
  }

  if (!replyText) {
    if (orderInfo) {
      replyText = `Order ${orderInfo.orderNumber}: Status is ${orderInfo.status} (Payment: ${orderInfo.paymentStatus}).${
        'tracking' in orderInfo && orderInfo.tracking?.url
          ? ` Tracking: ${orderInfo.tracking.number || ''} ${orderInfo.tracking.url}`
          : ''
      }`;
    } else if (/ship|deliver|return|cod|cash/i.test(lower)) {
      replyText =
        'NEXTWEAR offers Express Pan-India delivery (free above ₹4,999, ₹199 standard) with Cash on Delivery (COD) and 14-day hassle-free exchanges. Share your Order ID (e.g. NW-2026-XXXX) to check status.';
    } else {
      replyText =
        'Welcome to NEXTWEAR Support. Share your Order ID for live status, ask about our luxury apparel sizing/fabrics, or reply "human" to speak with an atelier specialist.';
    }
  }

  const sent = await sendMetaWhatsAppPayload({ toPhone: params.fromPhone, bodyText: replyText });
  if (sent.ok) {
    transcript.push({
      role: 'assistant',
      text: replyText,
      at: new Date().toISOString(),
      metaMessageId: sent.metaMessageId,
    });
    await dbRun(
      `UPDATE whatsapp_conversations SET transcript_json = $1, updated_at = NOW() WHERE customer_phone = $2`,
      [JSON.stringify(transcript.slice(-50)), params.fromPhone]
    );
  }

  return { action: 'replied', sentOk: sent.ok, error: sent.errorMessage };
}
