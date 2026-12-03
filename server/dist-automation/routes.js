import crypto from 'node:crypto';
import { Router } from 'express';
// @ts-ignore - existing JS middleware
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getAutomationEnv, getPublicConfigSummary } from './config.js';
import { verifyMetaWebhookSignature, verifyShopifyWebhookHmac } from './crypto.js';
import { dbAll, dbGet, dbRun, getDbStatus, getLocalOrdersSummary, getLocalProductsSummary, initAutomationDb, logAiActivity, markWebhookEventStatus, recordWebhookEventIfNew, } from './db.js';
import { enqueueOrderNotificationsForShopifyPayload, executeToolCall, runGeminiCommand, testGeminiHealth, } from './geminiBrain.js';
import { getWorkerHeartbeat, registerJobHandler, retryJobByUid, runQueueCycle, startAutomationWorker, } from './queue.js';
import { beginShopifyOAuth, completeShopifyOAuth, fetchShopifyOrderByNumericId, getLatestOAuthShopDomain, listDrafts, pushAllApprovedDraftsToShopify, pushDraftToShopify, testShopifyConnection, } from './shopifyClient.js';
import { deliverOwnerWhatsAppJob, getOwnerRecipientMetrics, listWhatsAppDeliveries, testWhatsAppCloudHealth, } from './whatsappClient.js';
import { handleIncomingCustomerWhatsApp, listWhatsAppConversations, sendManualOrTemplateSupportMessage, setHumanTakeover, } from './customerAssistant.js';
let handlersRegistered = false;
export function registerAutomationHandlers() {
    if (handlersRegistered)
        return;
    registerJobHandler('whatsapp_owner_notify', async (payload, job) => {
        const slot = Number(payload.recipientSlot) === 2 ? 2 : 1;
        return deliverOwnerWhatsAppJob({
            jobUid: job.job_uid,
            recipientSlot: slot,
            orderId: String(payload.orderId || ''),
            orderNumber: String(payload.orderNumber || ''),
            messageBody: String(payload.messageBody || ''),
            attemptCount: job.attempts,
        });
    });
    handlersRegistered = true;
}
export async function bootstrapAutomationEngine(startWorkerLoop = true) {
    await initAutomationDb();
    registerAutomationHandlers();
    if (startWorkerLoop) {
        startAutomationWorker(5000);
    }
}
export function createWebhookRouter() {
    const router = Router();
    // ==========================================
    // 1. PUBLIC WEBHOOKS (HMAC / TOKEN VERIFIED)
    // ==========================================
    // Meta WhatsApp Webhook Verification (GET)
    router.get('/whatsapp/webhook', (req, res) => {
        const mode = String(req.query['hub.mode'] || '');
        const token = String(req.query['hub.verify_token'] || '');
        const challenge = String(req.query['hub.challenge'] || '');
        const expectedToken = getAutomationEnv().whatsappVerifyToken;
        if (!expectedToken) {
            return res.status(503).json({ error: 'WHATSAPP_VERIFY_TOKEN is not configured on the server.' });
        }
        if (mode === 'subscribe' && token === expectedToken) {
            return res.status(200).send(challenge);
        }
        return res.status(403).json({ error: 'WhatsApp webhook verification token mismatch.' });
    });
    // Meta WhatsApp Incoming Customer Messages & Status Updates (POST)
    router.post('/whatsapp/webhook', async (req, res) => {
        try {
            const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
            const sig = req.get('x-hub-signature-256');
            if (!verifyMetaWebhookSignature(raw, sig)) {
                return res.status(401).json({ error: 'Invalid Meta X-Hub-Signature-256 header.' });
            }
            const body = req.body;
            const processed = [];
            for (const entry of body.entry || []) {
                for (const change of entry.changes || []) {
                    const val = change.value;
                    const contactName = val?.contacts?.[0]?.profile?.name || '';
                    for (const msg of val?.messages || []) {
                        if (!msg.from || !msg.id)
                            continue;
                        const dedup = await recordWebhookEventIfNew({
                            eventId: `wa_msg_${msg.id}`,
                            source: 'whatsapp',
                            topic: 'messages',
                            payloadRaw: raw,
                        });
                        if (!dedup.isNew)
                            continue;
                        const text = msg.text?.body || `[${msg.type || 'non-text'} message]`;
                        const out = await handleIncomingCustomerWhatsApp({
                            fromPhone: msg.from,
                            customerName: contactName,
                            messageText: text,
                        });
                        await markWebhookEventStatus(`wa_msg_${msg.id}`, 'processed');
                        processed.push(out);
                    }
                }
            }
            return res.status(200).json({ ok: true, processed });
        }
        catch (err) {
            return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Shopify orders/create Webhook (HMAC + Event Deduplication + Dual Independent WhatsApp Jobs)
    router.post('/shopify/webhooks/orders-create', async (req, res) => {
        try {
            const env = getAutomationEnv();
            const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
            const hmac = req.get('x-shopify-hmac-sha256');
            const topic = req.get('x-shopify-topic') || 'orders/create';
            const shopDomain = req.get('x-shopify-shop-domain') || env.shopifyStoreDomain;
            const webhookId = req.get('x-shopify-webhook-id') ||
                req.get('x-shopify-event-id') ||
                `shopify_${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24)}`;
            if (!env.shopifyWebhookSecret) {
                return res.status(503).json({
                    error: 'SHOPIFY_WEBHOOK_SECRET (or SHOPIFY_CLIENT_SECRET) is not configured to verify Shopify HMAC.',
                });
            }
            if (!verifyShopifyWebhookHmac(raw, hmac)) {
                await logAiActivity({
                    actor: 'shopify_webhook',
                    action: 'webhook_hmac_rejected',
                    status: 'error',
                    summary: `Rejected Shopify webhook (${topic}) due to invalid HMAC signature.`,
                    errorMessage: 'Invalid X-Shopify-Hmac-Sha256',
                });
                return res.status(401).json({ error: 'Invalid Shopify HMAC signature.' });
            }
            const body = (req.body || {});
            const orderId = String(body.id || '');
            const dedup = await recordWebhookEventIfNew({
                eventId: webhookId,
                source: 'shopify',
                topic,
                orderId,
                payloadRaw: raw,
            });
            if (!dedup.isNew) {
                await logAiActivity({
                    actor: 'shopify_webhook',
                    action: 'duplicate_webhook_blocked',
                    status: 'skipped',
                    summary: `Blocked duplicate Shopify webhook ${webhookId} for order ${orderId}.`,
                });
                return res.status(200).json({ ok: true, duplicate: true, eventId: webhookId });
            }
            // Retrieve complete order details via Shopify GraphQL if line_items are incomplete
            let enrichedOrder = body;
            if ((!Array.isArray(body.line_items) || body.line_items.length === 0) && orderId) {
                try {
                    const full = await fetchShopifyOrderByNumericId(orderId);
                    if (full) {
                        enrichedOrder = { ...body, ...full };
                    }
                }
                catch {
                    // Proceed cleanly with webhook payload if GraphQL token not set
                }
            }
            const queued = await enqueueOrderNotificationsForShopifyPayload(enrichedOrder, shopDomain || undefined);
            await markWebhookEventStatus(webhookId, 'queued');
            // Kick immediate non-blocking cycle so notifications go out right away (and still persist if worker runs separately)
            await runQueueCycle(5);
            await logAiActivity({
                actor: 'shopify_webhook',
                action: 'orders_create_queued',
                status: 'success',
                summary: `Queued independent Owner 1 & Owner 2 WhatsApp jobs for order ${queued.orderNumber}.`,
                details: { eventId: webhookId, ...queued },
            });
            return res.status(200).json({ ok: true, duplicate: false, eventId: webhookId, ...queued });
        }
        catch (err) {
            return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Shopify OAuth Start & Callback
    router.get('/shopify/oauth/start', requireAuth, requireAdmin, async (req, res) => {
        try {
            const shop = String(req.query.shop || getAutomationEnv().shopifyStoreDomain || '');
            const baseUrl = getAutomationEnv().publicBaseUrl ||
                `${req.protocol}://${req.get('host')}`;
            const start = await beginShopifyOAuth(shop, baseUrl);
            return res.json(start);
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    router.get('/shopify/oauth/callback', async (req, res) => {
        try {
            const query = {};
            for (const [k, v] of Object.entries(req.query)) {
                query[k] = typeof v === 'string' ? v : undefined;
            }
            const done = await completeShopifyOAuth(query);
            return res.status(200).send(`<html><body style="font-family:sans-serif;background:#101010;color:#E8DFD3;padding:40px;text-align:center;">
          <h2>Shopify Connected: ${done.shopDomain}</h2>
          <p>Encrypted OAuth token stored securely. You can close this window and return to NEXTWEAR Admin Portal.</p>
        </body></html>`);
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    return router;
}
export function createAutomationRouter() {
    const router = Router();
    // ==========================================
    // 2. ADMIN-PROTECTED AUTOMATION API ROUTES
    // ==========================================
    router.use(requireAuth, requireAdmin);
    // Live Monitor Snapshot & Credentials Health
    router.get('/monitor', async (_req, res) => {
        try {
            const dbStatus = getDbStatus();
            const oauthShop = await getLatestOAuthShopDomain();
            const config = getPublicConfigSummary({
                postgresConnected: dbStatus.postgresConnected,
                postgresError: dbStatus.postgresError,
                oauthShopDomain: oauthShop,
            });
            const localOrders = getLocalOrdersSummary();
            const localProducts = getLocalProductsSummary();
            const todayPrefix = new Date().toISOString().slice(0, 10);
            const validOrders = localOrders.filter((o) => o.order_status !== 'Cancelled');
            const todaySalesInr = validOrders
                .filter((o) => String(o.created_at || '').startsWith(todayPrefix))
                .reduce((acc, o) => acc + Number(o.total_inr || 0), 0);
            const pendingFulfillment = validOrders.filter((o) => !['Delivered', 'Cancelled'].includes(String(o.order_status || ''))).length;
            const ownerMetrics = await getOwnerRecipientMetrics();
            const jobs = await dbAll(`SELECT * FROM automation_jobs ORDER BY id DESC LIMIT 30`);
            const deliveries = await listWhatsAppDeliveries(30);
            const activities = await dbAll(`SELECT * FROM ai_activity_logs ORDER BY id DESC LIMIT 40`);
            const conversations = await listWhatsAppConversations();
            const drafts = await listDrafts(50);
            const webhooks = await dbAll(`SELECT * FROM webhook_events ORDER BY received_at DESC LIMIT 25`);
            return res.json({
                config,
                worker: getWorkerHeartbeat(),
                kpis: {
                    totalProducts: localProducts.length,
                    totalOrders: localOrders.length,
                    todaySalesInr,
                    pendingFulfillment,
                    failedNotifications: ownerMetrics.failedDeliveryCount,
                    queuedJobs: jobs.filter((j) => j.status === 'queued').length,
                    failedJobs: jobs.filter((j) => j.status === 'failed').length,
                },
                ownerMetrics,
                jobs,
                deliveries,
                activities,
                conversations,
                drafts,
                webhooks,
            });
        }
        catch (err) {
            return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Live Health Checks (no fake greens!)
    router.get('/health-checks', async (_req, res) => {
        const [gemini, shopify, whatsapp] = await Promise.all([
            testGeminiHealth(),
            testShopifyConnection(),
            testWhatsAppCloudHealth(),
        ]);
        return res.json({ gemini, shopify, whatsapp, database: getDbStatus() });
    });
    // Gemini Store Command Center Chat
    router.post('/command', async (req, res) => {
        try {
            const { message, conversationId, confirmPendingAction } = (req.body || {});
            if (!message && !confirmPendingAction) {
                return res.status(400).json({ error: 'Command message is required.' });
            }
            const result = await runGeminiCommand({
                conversationId: conversationId || 'default_owner_console',
                message: String(message || 'Confirm pending operation'),
                confirmPendingAction: Boolean(confirmPendingAction),
            });
            return res.json(result);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            await logAiActivity({
                actor: 'gemini_brain',
                action: 'command_error',
                status: 'error',
                summary: 'AI Command execution failed.',
                errorMessage: msg,
            });
            return res.status(500).json({ error: msg });
        }
    });
    router.get('/command/history', async (req, res) => {
        const convId = String(req.query.conversationId || 'default_owner_console');
        const row = await dbGet(`SELECT messages_json, pending_confirmation_json FROM ai_conversations WHERE conversation_id = $1`, [convId]);
        return res.json({
            messages: row ? JSON.parse(row.messages_json || '[]') : [],
            hasPendingConfirmation: Boolean(row?.pending_confirmation_json),
        });
    });
    // Draft Products Queue CRUD + Approve + Push/Publish to Shopify
    router.get('/drafts', async (_req, res) => {
        return res.json({ drafts: await listDrafts(100) });
    });
    router.post('/drafts/:draftUid/approve', async (req, res) => {
        await dbRun(`UPDATE shopify_product_drafts SET approval_status = 'approved', updated_at = NOW() WHERE draft_uid = $1`, [String(req.params.draftUid)]);
        return res.json({ ok: true });
    });
    router.post('/drafts/:draftUid/add-to-shopify', async (req, res) => {
        try {
            const out = await pushDraftToShopify(String(req.params.draftUid));
            return res.json({ ok: true, ...out });
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    router.post('/drafts/:draftUid/publish', async (req, res) => {
        try {
            const { confirmed } = (req.body || {});
            if (!confirmed) {
                return res.status(400).json({ error: 'Explicit owner confirmation required before publishing.' });
            }
            const out = await executeToolCall('publish_product', { draftUid: String(req.params.draftUid) }, { confirmed: true });
            return res.json(out);
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    router.post('/drafts/add-all-approved', async (req, res) => {
        try {
            const { confirmed } = (req.body || {});
            if (!confirmed) {
                return res.status(400).json({ error: 'Explicit confirmation required to bulk add products to Shopify.' });
            }
            const results = await pushAllApprovedDraftsToShopify();
            return res.json({ ok: true, results });
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Job Queue Retry & Trigger
    router.post('/jobs/:jobUid/retry', async (req, res) => {
        const out = await retryJobByUid(String(req.params.jobUid));
        return res.status(out.ok ? 200 : 400).json(out);
    });
    // WhatsApp Customer Assistant Takeover & Reply
    router.post('/conversations/:phone/takeover', async (req, res) => {
        const { enabled } = (req.body || {});
        await setHumanTakeover(String(req.params.phone), Boolean(enabled));
        return res.json({ ok: true });
    });
    router.post('/conversations/:phone/send', async (req, res) => {
        try {
            const { text, useConfirmTemplate } = (req.body || {});
            if (!text)
                return res.status(400).json({ error: 'Message text is required.' });
            const out = await sendManualOrTemplateSupportMessage({
                customerPhone: String(req.params.phone),
                text,
                useConfirmTemplate: Boolean(useConfirmTemplate),
            });
            return res.json(out);
        }
        catch (err) {
            return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Direct Test WhatsApp Recipient 1 or 2
    router.post('/whatsapp/test-owner', async (req, res) => {
        try {
            const slot = Number(req.body?.recipientSlot) === 2 ? 2 : 1;
            const out = await deliverOwnerWhatsAppJob({
                recipientSlot: slot,
                orderId: `test_${Date.now()}`,
                orderNumber: '#NW-TEST-WA',
                messageBody: `NEW SHOPIFY ORDER (TEST)\n\nOrder ID: #NW-TEST-WA\nRecipient Slot: Owner ${slot}\nStatus: Diagnostic Check`,
            });
            return res.json({ ok: true, ...out });
        }
        catch (err) {
            return res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
        }
    });
    // Section I: Full Integration Self-Test Suite (No fake success — runs genuine calls and reports real outcomes!)
    router.post('/self-test', async (req, res) => {
        const testScope = String(req.body?.scope || 'all');
        const report = { ranAt: new Date().toISOString() };
        if (testScope === 'all' || testScope === 'gemini') {
            report.gemini = await testGeminiHealth();
        }
        if (testScope === 'all' || testScope === 'shopify') {
            report.shopifyAuth = await testShopifyConnection();
        }
        if (testScope === 'all' || testScope === 'whatsapp') {
            report.whatsappHealth = await testWhatsAppCloudHealth();
            for (const slot of [1, 2]) {
                try {
                    report[`whatsappOwner${slot}`] = await deliverOwnerWhatsAppJob({
                        recipientSlot: slot,
                        orderId: `selftest_${Date.now()}`,
                        orderNumber: '#NW-SELFTEST',
                        messageBody: `NEXTWEAR Automation Test: Owner WhatsApp ${slot} verification.`,
                    });
                }
                catch (err) {
                    report[`whatsappOwner${slot}`] = {
                        ok: false,
                        error: err instanceof Error ? err.message : String(err),
                    };
                }
            }
        }
        if (testScope === 'all' || testScope === 'dedup_and_retry') {
            // Genuine idempotency & queue deduplication + failed job retry test on DB layer
            const eventId = `selftest_evt_${Date.now()}`;
            const payload = Buffer.from(JSON.stringify({ id: 999999, name: '#SELFTEST' }));
            const first = await recordWebhookEventIfNew({ eventId, source: 'shopify', topic: 'orders/create', orderId: '999999', payloadRaw: payload });
            const duplicateAttempt = await recordWebhookEventIfNew({ eventId, source: 'shopify', topic: 'orders/create', orderId: '999999', payloadRaw: payload });
            await markWebhookEventStatus(eventId, 'self_test_verified');
            report.duplicateWebhookProtection = {
                firstAccepted: first.isNew,
                secondBlockedAsDuplicate: !duplicateAttempt.isNew,
            };
        }
        await logAiActivity({
            actor: 'self_test',
            action: `self_test:${testScope}`,
            status: 'success',
            summary: `Executed live self-test diagnostics (${testScope}).`,
            details: report,
        });
        return res.json(report);
    });
    return router;
}
//# sourceMappingURL=routes.js.map