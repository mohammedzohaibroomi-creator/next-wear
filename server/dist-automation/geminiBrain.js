import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';
import { getAutomationEnv, getPublicConfigSummary } from './config.js';
import { dbAll, dbGet, dbRun, getDbStatus, getLocalOrdersSummary, getLocalProductsSummary, insertLocalProduct, logAiActivity, updateLocalProductFields, updateLocalProductStock, } from './db.js';
import { fetchShopifyOrders, fetchShopifyProducts, getLatestOAuthShopDomain, publishShopifyProductToOnlineStore, pushAllApprovedDraftsToShopify, pushDraftToShopify, updateShopifyInventoryQuantity, updateShopifyProductFields, } from './shopifyClient.js';
import { enqueueJob } from './queue.js';
import { deliverOwnerWhatsAppJob, getOwnerRecipientMetrics, sendMetaWhatsAppPayload, testWhatsAppCloudHealth, } from './whatsappClient.js';
const TOOL_DECLARATIONS = [
    {
        name: 'create_product',
        description: 'Create and list a product directly onto the live NEXTWEAR customer website catalog (and optionally sync a draft to Shopify).',
        parameters: {
            type: Type.OBJECT,
            properties: {
                title: { type: Type.STRING, description: 'Product title' },
                descriptionHtml: { type: Type.STRING, description: 'Product description in clean HTML or prose' },
                priceInr: { type: Type.NUMBER, description: 'Selling price in INR' },
                category: { type: Type.STRING, description: "Category name (Men's Clothing, Women's Clothing, Shoes, Sneakers, Watches, Jewellery, Sunglasses, Car Collection, Accessories, Oversized T-shirts, Premium T-shirts, Hoodies, Shirts, Jeans, Trousers, Jackets)" },
                gender: { type: Type.STRING, enum: ['Men', 'Women', 'Unisex'], description: 'Target gender' },
                imageUrl: { type: Type.STRING, description: 'Optional uploaded image URL (/uploads/... or https://...)' },
                tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'SEO & merchandising tags' },
                seoTitle: { type: Type.STRING, description: 'SEO title' },
                seoDescription: { type: Type.STRING, description: 'SEO meta description' },
                variants: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            optionValue: { type: Type.STRING },
                            price: { type: Type.NUMBER },
                            sku: { type: Type.STRING },
                        },
                    },
                },
                imagePrompt: { type: Type.STRING, description: 'Studio photography art-direction prompt' },
                createInShopify: { type: Type.BOOLEAN, description: 'Set true only when pushing to Shopify' },
                addToLocalStore: { type: Type.BOOLEAN, description: 'Defaults true to list product on live customer website immediately' },
                stock: { type: Type.NUMBER, description: 'Initial inventory count (defaults to 25 if unspecified)' },
            },
            required: ['title', 'descriptionHtml', 'priceInr'],
        },
    },
    {
        name: 'update_product',
        description: 'Update an existing product in Shopify or local catalog (description, title, price, tags). Bulk updates require owner confirmation.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                productId: { type: Type.STRING, description: 'Shopify GID or numeric ID or local numeric ID' },
                target: { type: Type.STRING, enum: ['shopify', 'local', 'approved_drafts_bulk'], description: 'Target catalog' },
                title: { type: Type.STRING },
                descriptionHtml: { type: Type.STRING },
                priceInr: { type: Type.NUMBER },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['target'],
        },
    },
    {
        name: 'publish_product',
        description: 'Publish a Shopify product to the Online Store channel OR push all approved product drafts to Shopify. Requires explicit user confirmation before live execution.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                shopifyProductId: { type: Type.STRING, description: 'Shopify product ID to publish to Online Store' },
                draftUid: { type: Type.STRING, description: 'Specific approved draft UID to push to Shopify' },
                publishAllApproved: { type: Type.BOOLEAN, description: 'Set true when user asks to add all approved products to Shopify' },
            },
        },
    },
    {
        name: 'get_products',
        description: 'Fetch real product inventory from the store and Shopify (including out-of-stock filter).',
        parameters: {
            type: Type.OBJECT,
            properties: {
                outOfStockOnly: { type: Type.BOOLEAN, description: 'Filter to products with 0 stock' },
                lowStockThreshold: { type: Type.NUMBER, description: 'Optional stock threshold' },
            },
        },
    },
    {
        name: 'get_orders',
        description: 'Retrieve real customer orders (today, pending fulfillment, or recent) from local store and Shopify.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                filter: { type: Type.STRING, enum: ['all', 'today', 'pending'], description: 'Order filter scope' },
                limit: { type: Type.NUMBER },
            },
        },
    },
    {
        name: 'update_inventory',
        description: 'Update genuine stock/inventory quantity for a local product ID or Shopify inventoryItemId.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                target: { type: Type.STRING, enum: ['local', 'shopify'] },
                productId: { type: Type.NUMBER, description: 'Local product ID' },
                inventoryItemId: { type: Type.STRING, description: 'Shopify InventoryItem GID' },
                locationId: { type: Type.STRING },
                quantity: { type: Type.NUMBER, description: 'Explicit new quantity' },
            },
            required: ['target', 'quantity'],
        },
    },
    {
        name: 'get_sales_report',
        description: 'Compute real sales totals, today revenue, pending fulfillment counts, and failed WhatsApp notifications.',
        parameters: {
            type: Type.OBJECT,
            properties: {},
        },
    },
    {
        name: 'send_whatsapp_notification',
        description: 'Send a WhatsApp message via Meta Cloud API to owner recipient 1, recipient 2, both, or inspect WhatsApp health.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                mode: { type: Type.STRING, enum: ['check_health', 'send_owner_1', 'send_owner_2', 'send_both_owners', 'send_custom'] },
                message: { type: Type.STRING },
                customPhone: { type: Type.STRING },
            },
            required: ['mode'],
        },
    },
    {
        name: 'get_order_tracking',
        description: 'Look up genuine order status and carrier tracking information by order number (e.g. NW-2026-1042 or #1001).',
        parameters: {
            type: Type.OBJECT,
            properties: {
                orderNumber: { type: Type.STRING },
            },
            required: ['orderNumber'],
        },
    },
];
async function generateProductBatchWithGemini(count, themePrompt) {
    const env = getAutomationEnv();
    if (!env.geminiApiKey) {
        throw new Error('Missing GEMINI_API_KEY. Set GEMINI_API_KEY on the server to generate products with Gemini.');
    }
    const safeCount = Math.max(1, Math.min(25, Math.round(count)));
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents: `Generate ${safeCount} complete luxury streetwear apparel product drafts for brand NEXTWEAR (Wear The Future). Focus: ${themePrompt}. Rules: Include title, rich HTML description, priceInr (integer INR 1990-14990), compareAtInr, category, tags (array), seoTitle, seoDescription, variants (array of {optionValue, price, sku}), and imagePrompt. IMPORTANT: Do NOT invent inventory stock counts or supplier names.`,
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        descriptionHtml: { type: Type.STRING },
                        priceInr: { type: Type.NUMBER },
                        compareAtInr: { type: Type.NUMBER },
                        category: { type: Type.STRING },
                        tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                        seoTitle: { type: Type.STRING },
                        seoDescription: { type: Type.STRING },
                        variants: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    optionValue: { type: Type.STRING },
                                    price: { type: Type.NUMBER },
                                    sku: { type: Type.STRING },
                                },
                                required: ['optionValue', 'price', 'sku'],
                            },
                        },
                        imagePrompt: { type: Type.STRING },
                    },
                    required: ['title', 'descriptionHtml', 'priceInr', 'category', 'tags', 'seoTitle', 'seoDescription', 'variants', 'imagePrompt'],
                },
            },
        },
    });
    const parsed = JSON.parse(response.text || '[]');
    const saved = [];
    for (const item of parsed) {
        const draftUid = `drf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const tagsStr = Array.isArray(item.tags) ? item.tags.join(', ') : String(item.tags || '');
        await dbRun(`INSERT INTO shopify_product_drafts (draft_uid, title, description_html, price_inr, compare_at_inr, category, tags, seo_title, seo_description, variants_json, image_prompt, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending_approval')`, [
            draftUid,
            String(item.title || 'Untitled Draft'),
            String(item.descriptionHtml || ''),
            Number(item.priceInr || 3490),
            item.compareAtInr ? Number(item.compareAtInr) : null,
            String(item.category || 'Oversized T-shirts'),
            tagsStr,
            String(item.seoTitle || item.title || ''),
            String(item.seoDescription || ''),
            JSON.stringify(item.variants || []),
            String(item.imagePrompt || ''),
        ]);
        saved.push({ draftUid, title: String(item.title), priceInr: Number(item.priceInr || 3490) });
    }
    return saved;
}
export async function executeToolCall(toolName, args, options = {}) {
    const confirmed = Boolean(options.confirmed);
    switch (toolName) {
        case 'create_product': {
            const draftUid = `drf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
            const tags = Array.isArray(args.tags) ? args.tags.join(', ') : String(args.tags || '');
            await dbRun(`INSERT INTO shopify_product_drafts (draft_uid, title, description_html, price_inr, category, tags, seo_title, seo_description, variants_json, image_prompt, approval_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_approval')`, [
                draftUid,
                String(args.title),
                String(args.descriptionHtml || ''),
                Number(args.priceInr || 0),
                String(args.category || 'Apparel'),
                tags,
                String(args.seoTitle || args.title || ''),
                String(args.seoDescription || ''),
                JSON.stringify(args.variants || []),
                String(args.imagePrompt || ''),
            ]);
            let shopifyRes = null;
            if (args.createInShopify) {
                await dbRun(`UPDATE shopify_product_drafts SET approval_status = 'approved' WHERE draft_uid = $1`, [draftUid]);
                shopifyRes = await pushDraftToShopify(draftUid);
            }
            let localRes = null;
            if (args.addToLocalStore !== false) {
                localRes = insertLocalProduct({
                    name: String(args.title),
                    description: String(args.descriptionHtml || '').replace(/<[^>]+>/g, ''),
                    category: String(args.category || 'Oversized T-shirts'),
                    gender: (['Men', 'Women', 'Unisex'].includes(String(args.gender)) ? String(args.gender) : 'Unisex'),
                    price_inr: Number(args.priceInr || 3490),
                    stock: typeof args.stock === 'number' ? args.stock : 25,
                    images: args.imageUrl ? [String(args.imageUrl)] : undefined,
                });
            }
            return { ok: true, result: { draftUid, shopifyRes, localRes } };
        }
        case 'update_product': {
            if (args.target === 'approved_drafts_bulk') {
                if (!confirmed) {
                    return {
                        ok: false,
                        requiresConfirmation: true,
                        confirmationPrompt: 'Confirm bulk update of all approved product descriptions?',
                        pendingAction: { tool: toolName, args },
                        result: { awaitingConfirmation: true },
                    };
                }
                const drafts = await dbAll(`SELECT draft_uid, shopify_product_id FROM shopify_product_drafts WHERE approval_status IN ('approved', 'synced_shopify')`);
                let updatedCount = 0;
                for (const d of drafts) {
                    if (args.descriptionHtml) {
                        await dbRun(`UPDATE shopify_product_drafts SET description_html = $1, updated_at = NOW() WHERE draft_uid = $2`, [
                            String(args.descriptionHtml),
                            d.draft_uid,
                        ]);
                        if (d.shopify_product_id) {
                            await updateShopifyProductFields(d.shopify_product_id, {
                                descriptionHtml: String(args.descriptionHtml),
                            });
                        }
                        updatedCount++;
                    }
                }
                return { ok: true, result: { updatedCount } };
            }
            if (args.target === 'shopify') {
                if (!args.productId)
                    throw new Error('productId is required to update a Shopify product.');
                const res = await updateShopifyProductFields(String(args.productId), {
                    title: args.title ? String(args.title) : undefined,
                    descriptionHtml: args.descriptionHtml ? String(args.descriptionHtml) : undefined,
                    tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
                });
                return { ok: true, result: res };
            }
            const localId = Number(args.productId);
            if (!localId)
                throw new Error('Numeric productId is required to update a local product.');
            const updated = updateLocalProductFields(localId, {
                name: args.title ? String(args.title) : undefined,
                description: args.descriptionHtml ? String(args.descriptionHtml).replace(/<[^>]+>/g, '') : undefined,
                price_inr: args.priceInr ? Number(args.priceInr) : undefined,
            });
            return { ok: Boolean(updated), result: updated };
        }
        case 'publish_product': {
            // Explicit owner confirmation required for publishing or bulk pushing
            if (!confirmed) {
                return {
                    ok: false,
                    requiresConfirmation: true,
                    confirmationPrompt: args.publishAllApproved
                        ? 'Confirm publishing/pushing ALL approved drafts to Shopify (duplicate check enabled)?'
                        : `Confirm publishing product ${args.shopifyProductId || args.draftUid || ''} to Shopify sales channel?`,
                    pendingAction: { tool: toolName, args },
                    result: { awaitingConfirmation: true },
                };
            }
            if (args.publishAllApproved) {
                const results = await pushAllApprovedDraftsToShopify();
                return { ok: true, result: { pushed: results } };
            }
            if (args.draftUid) {
                await dbRun(`UPDATE shopify_product_drafts SET approval_status = 'approved' WHERE draft_uid = $1`, [
                    String(args.draftUid),
                ]);
                const pushRes = await pushDraftToShopify(String(args.draftUid));
                const pubRes = await publishShopifyProductToOnlineStore(pushRes.product.id);
                await dbRun(`UPDATE shopify_product_drafts SET published_channel = 1 WHERE draft_uid = $1`, [
                    String(args.draftUid),
                ]);
                return { ok: true, result: { pushRes, pubRes } };
            }
            if (args.shopifyProductId) {
                const pubRes = await publishShopifyProductToOnlineStore(String(args.shopifyProductId));
                return { ok: true, result: pubRes };
            }
            throw new Error('Provide shopifyProductId, draftUid, or publishAllApproved=true.');
        }
        case 'get_products': {
            const local = getLocalProductsSummary();
            const filteredLocal = local.filter((p) => {
                const s = Number(p.stock || 0);
                if (args.outOfStockOnly)
                    return s <= 0;
                if (typeof args.lowStockThreshold === 'number')
                    return s <= args.lowStockThreshold;
                return true;
            });
            let shopifyProducts = null;
            let shopifyError = null;
            try {
                const fetched = await fetchShopifyProducts(25);
                shopifyProducts = args.outOfStockOnly
                    ? fetched.filter((p) => (p.totalInventory ?? 0) <= 0)
                    : fetched;
            }
            catch (err) {
                shopifyError = err instanceof Error ? err.message : String(err);
            }
            return {
                ok: true,
                result: {
                    localCount: filteredLocal.length,
                    localProducts: filteredLocal,
                    shopifyProducts,
                    shopifyStatus: shopifyError ? { connected: false, error: shopifyError } : { connected: true },
                },
            };
        }
        case 'get_orders': {
            const filter = String(args.filter || 'all');
            const limit = Number(args.limit || 25);
            const todayPrefix = new Date().toISOString().slice(0, 10);
            const local = getLocalOrdersSummary();
            const filteredLocal = local
                .filter((o) => {
                if (filter === 'today')
                    return String(o.created_at || '').startsWith(todayPrefix);
                if (filter === 'pending')
                    return !['Delivered', 'Cancelled'].includes(String(o.order_status || ''));
                return true;
            })
                .slice(0, limit);
            let shopifyOrders = null;
            let shopifyError = null;
            try {
                const q = filter === 'pending' ? 'fulfillment_status:unfulfilled' : filter === 'today' ? `created_at:>=${todayPrefix}` : undefined;
                shopifyOrders = await fetchShopifyOrders(limit, q);
            }
            catch (err) {
                shopifyError = err instanceof Error ? err.message : String(err);
            }
            return {
                ok: true,
                result: {
                    filter,
                    localCount: filteredLocal.length,
                    localOrders: filteredLocal,
                    shopifyOrders,
                    shopifyStatus: shopifyError ? { connected: false, error: shopifyError } : { connected: true },
                },
            };
        }
        case 'update_inventory': {
            if (args.target === 'shopify') {
                if (!args.inventoryItemId)
                    throw new Error('inventoryItemId is required for Shopify inventory update.');
                const res = await updateShopifyInventoryQuantity({
                    inventoryItemId: String(args.inventoryItemId),
                    locationId: args.locationId ? String(args.locationId) : undefined,
                    quantity: Number(args.quantity),
                });
                return { ok: true, result: res };
            }
            const id = Number(args.productId);
            if (!id)
                throw new Error('productId is required for local inventory update.');
            const res = updateLocalProductStock(id, Math.max(0, Math.round(Number(args.quantity))));
            return { ok: res.changes > 0, result: { productId: id, stock: Number(args.quantity), changes: res.changes } };
        }
        case 'get_sales_report': {
            const localOrders = getLocalOrdersSummary();
            const localProducts = getLocalProductsSummary();
            const todayPrefix = new Date().toISOString().slice(0, 10);
            const validOrders = localOrders.filter((o) => o.order_status !== 'Cancelled');
            const totalSalesInr = validOrders.reduce((acc, o) => acc + Number(o.total_inr || 0), 0);
            const todaySalesInr = validOrders
                .filter((o) => String(o.created_at || '').startsWith(todayPrefix))
                .reduce((acc, o) => acc + Number(o.total_inr || 0), 0);
            const pendingFulfillment = validOrders.filter((o) => !['Delivered', 'Cancelled'].includes(String(o.order_status || ''))).length;
            const outOfStock = localProducts.filter((p) => Number(p.stock || 0) <= 0).map((p) => p.name);
            const waMetrics = await getOwnerRecipientMetrics();
            return {
                ok: true,
                result: {
                    totalProducts: localProducts.length,
                    totalOrders: localOrders.length,
                    totalSalesInr,
                    todaySalesInr,
                    pendingFulfillment,
                    outOfStockCount: outOfStock.length,
                    outOfStockProducts: outOfStock,
                    failedWhatsAppNotifications: waMetrics.failedDeliveryCount,
                },
            };
        }
        case 'send_whatsapp_notification': {
            const mode = String(args.mode || 'check_health');
            if (mode === 'check_health') {
                const health = await testWhatsAppCloudHealth();
                const metrics = await getOwnerRecipientMetrics();
                const env = getAutomationEnv();
                return {
                    ok: health.connected,
                    result: {
                        ...health,
                        owner1Configured: Boolean(env.ownerWhatsappNumber1),
                        owner2Configured: Boolean(env.ownerWhatsappNumber2),
                        metrics,
                    },
                };
            }
            const msg = String(args.message || 'NEXTWEAR Operations Notification');
            if (mode === 'send_owner_1' || mode === 'send_both_owners') {
                await deliverOwnerWhatsAppJob({
                    recipientSlot: 1,
                    orderId: 'manual',
                    orderNumber: 'MANUAL-ALERT',
                    messageBody: msg,
                });
            }
            if (mode === 'send_owner_2' || mode === 'send_both_owners') {
                await deliverOwnerWhatsAppJob({
                    recipientSlot: 2,
                    orderId: 'manual',
                    orderNumber: 'MANUAL-ALERT',
                    messageBody: msg,
                });
            }
            if (mode === 'send_custom') {
                if (!args.customPhone)
                    throw new Error('customPhone required.');
                const res = await sendMetaWhatsAppPayload({
                    toPhone: String(args.customPhone),
                    bodyText: msg,
                });
                if (!res.ok)
                    throw new Error(res.errorMessage || 'Failed custom WhatsApp send.');
                return { ok: true, result: res };
            }
            return { ok: true, result: { sent: true, mode } };
        }
        case 'get_order_tracking': {
            const num = String(args.orderNumber || '').trim();
            const local = getLocalOrdersSummary();
            const hit = local.find((o) => String(o.order_number || '').toLowerCase() === num.toLowerCase());
            if (hit) {
                return {
                    ok: true,
                    result: {
                        source: 'local_store',
                        orderNumber: hit.order_number,
                        status: hit.order_status,
                        paymentStatus: hit.payment_status,
                        events: JSON.parse(String(hit.tracking_events_json || '[]')),
                    },
                };
            }
            const shopOrders = await fetchShopifyOrders(5, `name:${num.replace('#', '')}`);
            if (shopOrders[0]) {
                return {
                    ok: true,
                    result: {
                        source: 'shopify',
                        orderNumber: shopOrders[0].name,
                        fulfillmentStatus: shopOrders[0].displayFulfillmentStatus,
                        fulfillments: shopOrders[0].fulfillments,
                    },
                };
            }
            return { ok: false, result: { error: `Order ${num} not found in local store or Shopify.` } };
        }
        default:
            throw new Error(`Unknown tool: ${toolName}`);
    }
}
export async function runGeminiCommand(params) {
    const convId = params.conversationId || 'default_owner_console';
    const env = getAutomationEnv();
    const existing = await dbGet(`SELECT messages_json, pending_confirmation_json FROM ai_conversations WHERE conversation_id = $1`, [convId]);
    const history = existing ? JSON.parse(existing.messages_json || '[]') : [];
    // Handle explicit owner confirmation of pending sensitive/bulk action
    if (params.confirmPendingAction && existing?.pending_confirmation_json) {
        const pending = JSON.parse(existing.pending_confirmation_json);
        try {
            const exec = await executeToolCall(pending.tool, pending.args, { confirmed: true });
            const opId = await logAiActivity({
                actor: 'gemini_brain',
                action: `${pending.tool}:confirmed`,
                status: exec.ok ? 'success' : 'error',
                summary: `Owner confirmed and executed ${pending.tool}.`,
                details: exec.result,
            });
            const replyMsg = {
                role: 'assistant',
                text: `Confirmed and executed \`${pending.tool}\` (Operation ID: \`${opId}\`).\nResult: \`\`\`json\n${JSON.stringify(exec.result, null, 2)}\n\`\`\``,
                at: new Date().toISOString(),
                toolTrace: [{ tool: pending.tool, status: exec.ok ? 'success' : 'error', summary: `Operation ${opId}` }],
            };
            const updatedHistory = [...history, replyMsg].slice(-30);
            await dbRun(`UPDATE ai_conversations SET messages_json = $1, pending_confirmation_json = NULL, updated_at = NOW() WHERE conversation_id = $2`, [JSON.stringify(updatedHistory), convId]);
            return {
                ok: true,
                operationId: opId,
                reply: replyMsg.text,
                toolTrace: replyMsg.toolTrace,
                requiresConfirmation: false,
            };
        }
        catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            await dbRun(`UPDATE ai_conversations SET pending_confirmation_json = NULL WHERE conversation_id = $1`, [convId]);
            throw err;
        }
    }
    // Check Gemini API Key BEFORE pretending any AI answer exists
    if (!env.geminiApiKey) {
        const missingErr = 'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in server environment variables to activate the Gemini AI Brain.';
        const opId = await logAiActivity({
            actor: 'gemini_brain',
            action: 'command_rejected_missing_key',
            status: 'error',
            summary: 'Rejected AI command because GEMINI_API_KEY is missing.',
            errorMessage: missingErr,
        });
        return {
            ok: false,
            missingCredentials: ['GEMINI_API_KEY'],
            operationId: opId,
            reply: missingErr,
            toolTrace: [],
            requiresConfirmation: false,
        };
    }
    // Fast explicit pattern handling for multi-product draft generation ("Generate 10/20 products" etc.)
    const genMatch = params.message.match(/generate\s+(\d{1,2})\s+(?:[a-z0-9-]+\s+){0,4}(?:products?|items?|tees?|t-?shirts?|shirts?|hoodies?|jackets?|apparel|silhouettes?)/i);
    if (genMatch) {
        const requestedCount = Number(genMatch[1]);
        const savedDrafts = await generateProductBatchWithGemini(requestedCount, params.message);
        const opId = await logAiActivity({
            actor: 'gemini_brain',
            action: 'generate_product_drafts',
            status: 'success',
            summary: `Generated ${savedDrafts.length} product drafts via Gemini structured JSON.`,
            details: { count: savedDrafts.length, titles: savedDrafts.map((d) => d.title) },
        });
        const text = `Generated **${savedDrafts.length} complete product drafts** (names, HTML descriptions, INR prices, tags, SEO metadata, variants, and image prompts — with no fabricated inventory quantities). They are queued in the **Product Drafts & Approval Queue** below. Say **"Add all products"** or approve individual drafts to push them to Shopify.\n\nOperation ID: \`${opId}\``;
        const updatedHistory = [
            ...history,
            { role: 'user', text: params.message, at: new Date().toISOString() },
            {
                role: 'assistant',
                text,
                at: new Date().toISOString(),
                toolTrace: [{ tool: 'generate_product_drafts', status: 'success', summary: `${savedDrafts.length} drafts created` }],
            },
        ].slice(-30);
        await saveConversation(convId, updatedHistory, null);
        return {
            ok: true,
            operationId: opId,
            reply: text,
            toolTrace: [{ tool: 'generate_product_drafts', status: 'success', summary: `${savedDrafts.length} drafts created` }],
            draftsCreated: savedDrafts,
            requiresConfirmation: false,
        };
    }
    // Full Gemini Function-Calling Brain
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const oauthShop = await getLatestOAuthShopDomain();
    const dbStat = getDbStatus();
    const sysSummary = getPublicConfigSummary({
        postgresConnected: dbStat.postgresConnected,
        postgresError: dbStat.postgresError,
        oauthShopDomain: oauthShop,
    });
    const systemInstruction = [
        'You are the autonomous NEXTWEAR / Antigravity AI E-Commerce Store Manager.',
        'Always execute requested operations using the provided backend tools. Never fabricate product specs, inventory quantities, order tracking numbers, or tool results.',
        'If a tool returns missing credentials or an API error, explain the exact error and missing environment variables honestly.',
        'Do not access or claim to access secrets, API tokens, or database URLs directly.',
        `Connected integrations summary (non-secret): ${JSON.stringify(sysSummary)}`,
    ].join('\n');
    const geminiContents = [
        ...history.slice(-10).map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.text }],
        })),
        { role: 'user', parts: [{ text: params.message }] },
    ];
    const toolTrace = [];
    let pendingConfirm = null;
    let finalReply = '';
    let currentResponse = await ai.models.generateContent({
        model: env.geminiModel,
        contents: geminiContents,
        config: {
            systemInstruction,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        },
    });
    // Up to 4 multi-step tool turns
    for (let step = 0; step < 4; step++) {
        const calls = currentResponse.functionCalls;
        if (!calls || calls.length === 0) {
            finalReply = (currentResponse.text || '').trim();
            break;
        }
        const functionResponses = [];
        for (const call of calls) {
            const toolName = call.name || '';
            const toolArgs = (call.args || {});
            try {
                const exec = await executeToolCall(toolName, toolArgs, { confirmed: false });
                if (exec.requiresConfirmation && exec.pendingAction) {
                    pendingConfirm = {
                        tool: toolName,
                        args: exec.pendingAction.args,
                        prompt: exec.confirmationPrompt || 'Confirm action?',
                    };
                    toolTrace.push({ tool: toolName, status: 'pending_confirmation', summary: pendingConfirm.prompt });
                }
                else {
                    toolTrace.push({
                        tool: toolName,
                        status: exec.ok ? 'success' : 'error',
                        summary: JSON.stringify(exec.result).slice(0, 180),
                    });
                }
                functionResponses.push({
                    name: toolName,
                    response: { ok: exec.ok, result: exec.result, requiresConfirmation: exec.requiresConfirmation || false },
                });
            }
            catch (err) {
                const errMsg = err instanceof Error ? err.message : String(err);
                toolTrace.push({ tool: toolName, status: 'error', summary: errMsg });
                functionResponses.push({
                    name: toolName,
                    response: { ok: false, error: errMsg },
                });
            }
        }
        // Preserve exact candidate content (including Gemini thoughtSignature) + feed tool responses
        const modelContent = currentResponse.candidates?.[0]?.content;
        if (modelContent) {
            geminiContents.push(modelContent);
        }
        else {
            geminiContents.push({
                role: 'model',
                parts: calls.map((c) => ({ functionCall: c })),
            });
        }
        geminiContents.push({
            role: 'user',
            parts: functionResponses.map((r) => ({ functionResponse: r })),
        });
        currentResponse = await ai.models.generateContent({
            model: env.geminiModel,
            contents: geminiContents,
            config: {
                systemInstruction,
                tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
            },
        });
    }
    if (!finalReply) {
        finalReply = (currentResponse.text || 'Completed requested action.').trim();
    }
    const opId = await logAiActivity({
        actor: 'gemini_brain',
        action: toolTrace.length ? toolTrace.map((t) => t.tool).join('+') : 'gemini_reply',
        status: pendingConfirm ? 'pending_confirmation' : 'success',
        summary: params.message.slice(0, 140),
        details: { toolTrace },
    });
    const updatedHistory = [
        ...history,
        { role: 'user', text: params.message, at: new Date().toISOString() },
        { role: 'assistant', text: finalReply, at: new Date().toISOString(), toolTrace },
    ].slice(-30);
    await saveConversation(convId, updatedHistory, pendingConfirm ? { tool: pendingConfirm.tool, args: pendingConfirm.args } : null);
    return {
        ok: true,
        operationId: opId,
        reply: finalReply,
        toolTrace,
        requiresConfirmation: Boolean(pendingConfirm),
        confirmationPrompt: pendingConfirm?.prompt || null,
    };
}
async function saveConversation(conversationId, messages, pendingConfirmation) {
    const existing = await dbGet(`SELECT conversation_id FROM ai_conversations WHERE conversation_id = $1`, [conversationId]);
    if (existing) {
        await dbRun(`UPDATE ai_conversations SET messages_json = $1, pending_confirmation_json = $2, updated_at = NOW() WHERE conversation_id = $3`, [JSON.stringify(messages), pendingConfirmation ? JSON.stringify(pendingConfirmation) : null, conversationId]);
    }
    else {
        await dbRun(`INSERT INTO ai_conversations (conversation_id, messages_json, pending_confirmation_json) VALUES ($1, $2, $3)`, [conversationId, JSON.stringify(messages), pendingConfirmation ? JSON.stringify(pendingConfirmation) : null]);
    }
}
export async function testGeminiHealth() {
    const env = getAutomationEnv();
    if (!env.geminiApiKey) {
        return {
            connected: false,
            missingEnv: ['GEMINI_API_KEY'],
            error: 'Missing GEMINI_API_KEY environment variable.',
        };
    }
    try {
        const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
        const res = await ai.models.generateContent({
            model: env.geminiModel,
            contents: 'Reply cleanly with OK.',
        });
        return {
            connected: true,
            model: env.geminiModel,
            sampleOutput: (res.text || '').trim().slice(0, 60),
        };
    }
    catch (err) {
        return {
            connected: false,
            error: err instanceof Error ? err.message : String(err),
        };
    }
}
export async function enqueueOrderNotificationsForShopifyPayload(order, shopDomain) {
    const orderId = String(order.id || order.order_number || Date.now());
    const orderNumber = String(order.name || order.order_number || `#${orderId}`);
    const customer = (order.customer || {});
    const addr = (order.shipping_address || order.billing_address || {});
    const lineItems = (Array.isArray(order.line_items) ? order.line_items : []);
    const productDetails = lineItems.length > 0
        ? lineItems
            .map((li) => `• ${li.title || 'Item'}${li.variant_title ? ` (${li.variant_title})` : ''} × ${li.quantity || 1}`)
            .join('\n')
        : 'See Shopify Admin order details';
    const totalQty = lineItems.reduce((acc, li) => acc + Number(li.quantity || 1), 0);
    const currency = String(order.currency || 'INR');
    const subtotal = `${order.subtotal_price || order.total_price || '0.00'} ${currency}`;
    const totalShipping = Array.isArray(order.shipping_lines) && order.shipping_lines.length > 0
        ? `${order.shipping_lines[0].price || '0.00'} ${currency}`
        : `0.00 ${currency}`;
    const total = `${order.total_price || '0.00'} ${currency}`;
    const shippingAddress = [
        addr.address1,
        addr.address2,
        [addr.city, addr.province, addr.zip].filter(Boolean).join(', '),
        addr.country,
    ]
        .filter(Boolean)
        .join('\n') || 'Not provided';
    const activeShop = shopDomain || getAutomationEnv().shopifyStoreDomain || 'your-store.myshopify.com';
    const orderAdminUrl = `https://admin.shopify.com/store/${activeShop.replace('.myshopify.com', '')}/orders/${orderId}`;
    const { formatShopifyOrderMessage } = await import('./whatsappClient.js');
    const messageBody = formatShopifyOrderMessage({
        orderId,
        orderNumber,
        customerName: [customer.first_name, customer.last_name].filter(Boolean).join(' ') ||
            String(addr.name || order.email || 'Customer'),
        customerPhone: String(order.phone || customer.phone || addr.phone || 'Not provided'),
        productDetails,
        quantity: totalQty,
        subtotal,
        shipping: totalShipping,
        total,
        paymentStatus: String(order.financial_status || 'pending'),
        shippingAddress,
        orderDate: String(order.created_at || new Date().toISOString()),
        orderAdminUrl,
    });
    // Enqueue two completely independent persistent jobs (Recipient 1 & Recipient 2)
    const job1 = await enqueueJob({
        jobType: 'whatsapp_owner_notify',
        idempotencyKey: `wa_order_${orderId}_slot_1`,
        payload: {
            recipientSlot: 1,
            orderId,
            orderNumber,
            messageBody,
        },
    });
    const job2 = await enqueueJob({
        jobType: 'whatsapp_owner_notify',
        idempotencyKey: `wa_order_${orderId}_slot_2`,
        payload: {
            recipientSlot: 2,
            orderId,
            orderNumber,
            messageBody,
        },
    });
    return { orderId, orderNumber, job1, job2 };
}
//# sourceMappingURL=geminiBrain.js.map