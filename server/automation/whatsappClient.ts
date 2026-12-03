import crypto from 'node:crypto';
import { getAutomationEnv, maskPhone } from './config.js';
import { dbAll, dbGet, dbRun, logAiActivity } from './db.js';
import { redactSecrets } from './crypto.js';

export interface ShopifyOrderNotificationInput {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productDetails: string;
  quantity: number | string;
  subtotal: string;
  shipping: string;
  total: string;
  paymentStatus: string;
  shippingAddress: string;
  orderDate: string;
  orderAdminUrl: string;
}

export function formatShopifyOrderMessage(data: ShopifyOrderNotificationInput): string {
  return [
    'NEW SHOPIFY ORDER',
    '',
    `Order ID: ${data.orderNumber}`,
    '',
    `Customer: ${data.customerName}`,
    `Phone: ${data.customerPhone}`,
    '',
    'PRODUCT DETAILS:',
    data.productDetails,
    '',
    `Quantity: ${data.quantity}`,
    `Subtotal: ${data.subtotal}`,
    `Shipping: ${data.shipping}`,
    `Total: ${data.total}`,
    `Payment Status: ${data.paymentStatus}`,
    '',
    'DELIVERY ADDRESS:',
    data.shippingAddress,
    '',
    `Order Date: ${data.orderDate}`,
    '',
    'Shopify Admin Link:',
    data.orderAdminUrl,
  ].join('\n');
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export async function testWhatsAppCloudHealth(): Promise<{
  connected: boolean;
  missingEnv?: string[];
  phoneInfo?: { verified_name?: string; display_phone_number?: string; quality_rating?: string; id?: string };
  error?: string;
}> {
  const env = getAutomationEnv();
  const missingEnv: string[] = [];
  if (!env.whatsappPhoneNumberId) missingEnv.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!env.whatsappAccessToken) missingEnv.push('WHATSAPP_ACCESS_TOKEN');
  if (!env.whatsappBusinessAccountId) missingEnv.push('WHATSAPP_BUSINESS_ACCOUNT_ID');
  if (!env.whatsappVerifyToken) missingEnv.push('WHATSAPP_VERIFY_TOKEN');

  if (missingEnv.length > 0) {
    return {
      connected: false,
      missingEnv,
      error: `WhatsApp Cloud API credentials incomplete. Missing: ${missingEnv.join(', ')}`,
    };
  }

  try {
    const url = `https://graph.facebook.com/${env.metaGraphApiVersion}/${env.whatsappPhoneNumberId}?fields=verified_name,display_phone_number,quality_rating`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${env.whatsappAccessToken}` },
    });
    const json = (await res.json().catch(() => ({}))) as {
      verified_name?: string;
      display_phone_number?: string;
      quality_rating?: string;
      id?: string;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        connected: false,
        error: json.error?.message || `Meta Graph API returned HTTP ${res.status}`,
      };
    }
    return { connected: true, phoneInfo: json };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function sendMetaWhatsAppPayload(params: {
  toPhone: string;
  bodyText: string;
  templateName?: string;
  templateLang?: string;
  templateVariables?: string[];
}): Promise<{
  ok: boolean;
  httpStatus: number;
  metaMessageId: string | null;
  responseJson: unknown;
  errorMessage: string | null;
}> {
  const env = getAutomationEnv();
  if (!env.whatsappPhoneNumberId || !env.whatsappAccessToken) {
    return {
      ok: false,
      httpStatus: 0,
      metaMessageId: null,
      responseJson: { error: 'Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN' },
      errorMessage: 'Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN',
    };
  }

  const recipient = normalizePhone(params.toPhone);
  if (recipient.length < 8) {
    return {
      ok: false,
      httpStatus: 0,
      metaMessageId: null,
      responseJson: { error: 'Invalid recipient phone number' },
      errorMessage: 'Invalid recipient phone number',
    };
  }

  const endpoint = `https://graph.facebook.com/${env.metaGraphApiVersion}/${env.whatsappPhoneNumberId}/messages`;

  const payload = params.templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.templateLang || 'en' },
          ...(params.templateVariables && params.templateVariables.length > 0
            ? {
                components: [
                  {
                    type: 'body',
                    parameters: params.templateVariables.map((t) => ({ type: 'text', text: t.slice(0, 1024) })),
                  },
                ],
              }
            : {}),
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: params.bodyText.slice(0, 4096),
        },
      };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.whatsappAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    return {
      ok: false,
      httpStatus: res.status,
      metaMessageId: null,
      responseJson: redactSecrets(json),
      errorMessage: json.error?.message || `Meta Cloud API HTTP ${res.status}`,
    };
  }

  return {
    ok: true,
    httpStatus: res.status,
    metaMessageId: json.messages?.[0]?.id || null,
    responseJson: redactSecrets(json),
    errorMessage: null,
  };
}

export async function deliverOwnerWhatsAppJob(params: {
  jobUid?: string;
  recipientSlot: 1 | 2;
  orderId: string;
  orderNumber: string;
  messageBody: string;
  templateVariables?: string[];
  attemptCount?: number;
}) {
  const env = getAutomationEnv();
  const targetPhone =
    params.recipientSlot === 1 ? env.ownerWhatsappNumber1 : env.ownerWhatsappNumber2;
  const envName =
    params.recipientSlot === 1 ? 'OWNER_WHATSAPP_NUMBER_1' : 'OWNER_WHATSAPP_NUMBER_2';
  const masked = maskPhone(targetPhone) || `${envName}_NOT_SET`;
  const deliveryUid = `wa_${params.recipientSlot}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  if (!targetPhone) {
    const errMsg = `${envName} is not configured in environment variables.`;
    await dbRun(
      `INSERT INTO whatsapp_deliveries (delivery_uid, job_uid, order_id, order_number, recipient_slot, recipient_phone_masked, message_type, template_name, status, http_status, error_message, attempt_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'failed', 0, $9, $10)`,
      [
        deliveryUid,
        params.jobUid || null,
        params.orderId,
        params.orderNumber,
        params.recipientSlot,
        masked,
        env.whatsappOrderTemplateName ? 'template' : 'text',
        env.whatsappOrderTemplateName || null,
        errMsg,
        params.attemptCount || 1,
      ]
    );
    throw new Error(errMsg);
  }

  const sendRes = await sendMetaWhatsAppPayload({
    toPhone: targetPhone,
    bodyText: params.messageBody,
    templateName: env.whatsappOrderTemplateName || undefined,
    templateLang: env.whatsappOrderTemplateLang,
    templateVariables: params.templateVariables,
  });

  await dbRun(
    `INSERT INTO whatsapp_deliveries (delivery_uid, job_uid, order_id, order_number, recipient_slot, recipient_phone_masked, message_type, template_name, status, meta_message_id, http_status, response_json, error_message, attempt_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [
      deliveryUid,
      params.jobUid || null,
      params.orderId,
      params.orderNumber,
      params.recipientSlot,
      masked,
      env.whatsappOrderTemplateName ? 'template' : 'text',
      env.whatsappOrderTemplateName || null,
      sendRes.ok ? 'sent' : 'failed',
      sendRes.metaMessageId,
      sendRes.httpStatus,
      JSON.stringify(sendRes.responseJson),
      sendRes.errorMessage,
      params.attemptCount || 1,
    ]
  );

  if (!sendRes.ok) {
    throw new Error(sendRes.errorMessage || `WhatsApp delivery to recipient ${params.recipientSlot} failed.`);
  }

  await logAiActivity({
    actor: 'whatsapp_worker',
    action: `whatsapp_owner_notify_slot_${params.recipientSlot}`,
    status: 'success',
    summary: `Sent order ${params.orderNumber} alert to Owner ${params.recipientSlot} (${masked}).`,
    details: { deliveryUid, metaMessageId: sendRes.metaMessageId },
  });

  return {
    deliveryUid,
    recipientSlot: params.recipientSlot,
    metaMessageId: sendRes.metaMessageId,
    httpStatus: sendRes.httpStatus,
  };
}

export async function listWhatsAppDeliveries(limit = 50) {
  return dbAll(
    `SELECT * FROM whatsapp_deliveries ORDER BY id DESC LIMIT $1`,
    [limit]
  );
}

export async function getOwnerRecipientMetrics() {
  const rec1 = await dbGet<{ status: string; error_message: string | null; updated_at: string }>(
    `SELECT status, error_message, updated_at FROM whatsapp_deliveries WHERE recipient_slot = 1 ORDER BY id DESC LIMIT 1`
  );
  const rec2 = await dbGet<{ status: string; error_message: string | null; updated_at: string }>(
    `SELECT status, error_message, updated_at FROM whatsapp_deliveries WHERE recipient_slot = 2 ORDER BY id DESC LIMIT 1`
  );
  const failedCount = await dbGet<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM whatsapp_deliveries WHERE status = 'failed'`
  );
  return {
    recipient1LastDelivery: rec1,
    recipient2LastDelivery: rec2,
    failedDeliveryCount: Number(failedCount?.cnt || 0),
  };
}
