export interface IntegrationStatus {
  configured: boolean;
  missingEnv: string[];
  details: Record<string, string | boolean | number | null>;
}

export interface SystemConfigSummary {
  database: IntegrationStatus;
  gemini: IntegrationStatus;
  shopify: IntegrationStatus;
  whatsapp: IntegrationStatus;
  ownerRecipients: {
    recipient1: { slot: 1; configured: boolean; maskedPhone: string | null; envKey: string };
    recipient2: { slot: 2; configured: boolean; maskedPhone: string | null; envKey: string };
  };
  security: {
    encryptionKeyConfigured: boolean;
    shopifyWebhookSecretConfigured: boolean;
    metaAppSecretConfigured: boolean;
  };
  deployment: {
    publicBaseUrl: string | null;
    nodeEnv: string;
    workerEnabled: boolean;
  };
}

export function maskPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.length < 4) return '****';
  return `${digits.slice(0, 3)}••••${digits.slice(-4)}`;
}

export function getAutomationEnv() {
  return {
    databaseUrl: (process.env.DATABASE_URL || '').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),

    shopifyStoreDomain: (process.env.SHOPIFY_STORE_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/$/, ''),
    shopifyClientId: (process.env.SHOPIFY_CLIENT_ID || '').trim(),
    shopifyClientSecret: (process.env.SHOPIFY_CLIENT_SECRET || '').trim(),
    shopifyAdminAccessToken: (process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '').trim(),
    shopifyWebhookSecret: (process.env.SHOPIFY_WEBHOOK_SECRET || process.env.SHOPIFY_CLIENT_SECRET || '').trim(),
    shopifyApiVersion: (process.env.SHOPIFY_API_VERSION || '2025-01').trim(),
    shopifyScopes: (
      process.env.SHOPIFY_SCOPES ||
      'read_products,write_products,read_inventory,write_inventory,read_orders,write_orders,read_customers,read_fulfillments,read_publications,write_publications'
    ).trim(),

    whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
    whatsappAccessToken: (process.env.WHATSAPP_ACCESS_TOKEN || '').trim(),
    whatsappBusinessAccountId: (process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '').trim(),
    whatsappVerifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || '').trim(),
    ownerWhatsappNumber1: (process.env.OWNER_WHATSAPP_NUMBER_1 || '').trim(),
    ownerWhatsappNumber2: (process.env.OWNER_WHATSAPP_NUMBER_2 || '').trim(),
    metaGraphApiVersion: (process.env.META_GRAPH_API_VERSION || 'v21.0').trim(),
    metaAppSecret: (process.env.META_APP_SECRET || '').trim(),
    whatsappOrderTemplateName: (process.env.WHATSAPP_ORDER_TEMPLATE_NAME || '').trim(),
    whatsappOrderTemplateLang: (process.env.WHATSAPP_ORDER_TEMPLATE_LANG || 'en').trim(),
    whatsappConfirmTemplateName: (process.env.WHATSAPP_CONFIRM_TEMPLATE_NAME || '').trim(),

    encryptionSecret: (process.env.ENCRYPTION_SECRET || '').trim(),
    publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/$/, '') || null,
    nodeEnv: (process.env.NODE_ENV || 'development').trim(),
    workerEnabled: process.env.AUTOMATION_WORKER_DISABLED !== 'true',
  };
}

export function getPublicConfigSummary(opts: {
  postgresConnected: boolean;
  postgresError: string | null;
  oauthShopDomain: string | null;
}): SystemConfigSummary {
  const env = getAutomationEnv();

  const dbMissing: string[] = [];
  if (!env.databaseUrl) dbMissing.push('DATABASE_URL');

  const geminiMissing: string[] = [];
  if (!env.geminiApiKey) geminiMissing.push('GEMINI_API_KEY');

  const activeShopDomain = opts.oauthShopDomain || env.shopifyStoreDomain;
  const hasShopifyToken = Boolean(opts.oauthShopDomain || env.shopifyAdminAccessToken);
  const shopifyMissing: string[] = [];
  if (!activeShopDomain) shopifyMissing.push('SHOPIFY_STORE_DOMAIN');
  if (!hasShopifyToken) shopifyMissing.push('SHOPIFY_ADMIN_ACCESS_TOKEN (or complete OAuth via SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET)');

  const waMissing: string[] = [];
  if (!env.whatsappPhoneNumberId) waMissing.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!env.whatsappAccessToken) waMissing.push('WHATSAPP_ACCESS_TOKEN');
  if (!env.whatsappBusinessAccountId) waMissing.push('WHATSAPP_BUSINESS_ACCOUNT_ID');
  if (!env.whatsappVerifyToken) waMissing.push('WHATSAPP_VERIFY_TOKEN');

  return {
    database: {
      configured: opts.postgresConnected,
      missingEnv: dbMissing,
      details: {
        engine: opts.postgresConnected ? 'postgresql' : 'sqlite_fallback',
        postgresConnected: opts.postgresConnected,
        postgresError: opts.postgresError,
      },
    },
    gemini: {
      configured: geminiMissing.length === 0,
      missingEnv: geminiMissing,
      details: {
        model: env.geminiModel,
        sdk: '@google/genai',
      },
    },
    shopify: {
      configured: shopifyMissing.length === 0,
      missingEnv: shopifyMissing,
      details: {
        storeDomain: activeShopDomain || null,
        apiVersion: env.shopifyApiVersion,
        oauthReady: Boolean(env.shopifyClientId && env.shopifyClientSecret),
        oauthConnected: Boolean(opts.oauthShopDomain),
      },
    },
    whatsapp: {
      configured: waMissing.length === 0,
      missingEnv: waMissing,
      details: {
        graphVersion: env.metaGraphApiVersion,
        phoneNumberIdSet: Boolean(env.whatsappPhoneNumberId),
        wabaIdSet: Boolean(env.whatsappBusinessAccountId),
        verifyTokenSet: Boolean(env.whatsappVerifyToken),
        orderTemplateConfigured: Boolean(env.whatsappOrderTemplateName),
      },
    },
    ownerRecipients: {
      recipient1: {
        slot: 1,
        configured: Boolean(env.ownerWhatsappNumber1),
        maskedPhone: maskPhone(env.ownerWhatsappNumber1),
        envKey: 'OWNER_WHATSAPP_NUMBER_1',
      },
      recipient2: {
        slot: 2,
        configured: Boolean(env.ownerWhatsappNumber2),
        maskedPhone: maskPhone(env.ownerWhatsappNumber2),
        envKey: 'OWNER_WHATSAPP_NUMBER_2',
      },
    },
    security: {
      encryptionKeyConfigured: Boolean(env.encryptionSecret),
      shopifyWebhookSecretConfigured: Boolean(env.shopifyWebhookSecret),
      metaAppSecretConfigured: Boolean(env.metaAppSecret),
    },
    deployment: {
      publicBaseUrl: env.publicBaseUrl,
      nodeEnv: env.nodeEnv,
      workerEnabled: env.workerEnabled,
    },
  };
}
