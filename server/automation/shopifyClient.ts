import crypto from 'node:crypto';
import { getAutomationEnv } from './config.js';
import { decryptSecret, encryptSecret, verifyShopifyOAuthHmac } from './crypto.js';
import { dbAll, dbGet, dbRun, logAiActivity } from './db.js';

export interface ShopifyCredentials {
  shopDomain: string;
  accessToken: string;
  source: 'oauth_db' | 'env';
}

export interface ProductDraftRow {
  id: number;
  draft_uid: string;
  title: string;
  description_html: string;
  price_inr: number;
  compare_at_inr: number | null;
  category: string;
  tags: string;
  seo_title: string;
  seo_description: string;
  variants_json: string;
  image_prompt: string;
  image_url: string | null;
  approval_status: string;
  shopify_product_id: string | null;
  shopify_handle: string | null;
  published_channel: number;
  last_error: string | null;
  created_at: string;
}

export async function getActiveShopifyCredentials(): Promise<{
  ok: true;
  creds: ShopifyCredentials;
} | {
  ok: false;
  missingEnv: string[];
  error: string;
}> {
  const env = getAutomationEnv();
  const dbConn = await dbGet<{ shop_domain: string; encrypted_access_token: string }>(
    `SELECT shop_domain, encrypted_access_token FROM shopify_connections ORDER BY updated_at DESC LIMIT 1`
  );

  if (dbConn) {
    try {
      const token = decryptSecret(dbConn.encrypted_access_token);
      return {
        ok: true,
        creds: {
          shopDomain: dbConn.shop_domain,
          accessToken: token,
          source: 'oauth_db',
        },
      };
    } catch {
      // Fallback to env if stored secret cannot be decrypted (e.g. rotated ENCRYPTION_SECRET)
    }
  }

  const missingEnv: string[] = [];
  if (!env.shopifyStoreDomain) missingEnv.push('SHOPIFY_STORE_DOMAIN');
  if (!env.shopifyAdminAccessToken) {
    missingEnv.push('SHOPIFY_ADMIN_ACCESS_TOKEN (or complete Shopify OAuth with SHOPIFY_CLIENT_ID & SHOPIFY_CLIENT_SECRET)');
  }

  if (missingEnv.length > 0) {
    return {
      ok: false,
      missingEnv,
      error: `Shopify credentials not configured. Missing: ${missingEnv.join(', ')}`,
    };
  }

  return {
    ok: true,
    creds: {
      shopDomain: env.shopifyStoreDomain,
      accessToken: env.shopifyAdminAccessToken,
      source: 'env',
    },
  };
}

export async function getLatestOAuthShopDomain(): Promise<string | null> {
  const row = await dbGet<{ shop_domain: string }>(
    `SELECT shop_domain FROM shopify_connections ORDER BY updated_at DESC LIMIT 1`
  );
  return row?.shop_domain || null;
}

export async function beginShopifyOAuth(shopInput: string, callbackBaseUrl: string): Promise<{
  authorizeUrl: string;
  state: string;
  shopDomain: string;
}> {
  const env = getAutomationEnv();
  if (!env.shopifyClientId || !env.shopifyClientSecret) {
    throw new Error('Missing Shopify OAuth credentials: SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET are required.');
  }
  const cleanShop = shopInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(cleanShop)) {
    throw new Error('Invalid Shopify store domain. Expected format: your-store.myshopify.com');
  }

  const state = crypto.randomBytes(16).toString('hex');
  const expiresIso = new Date(Date.now() + 10 * 60_000).toISOString();
  await dbRun(
    `INSERT INTO shopify_oauth_states (state, shop_domain, expires_at) VALUES ($1, $2, $3)`,
    [state, cleanShop, expiresIso]
  );

  const redirectUri = `${callbackBaseUrl.replace(/\/$/, '')}/api/shopify/oauth/callback`;
  const params = new URLSearchParams({
    client_id: env.shopifyClientId,
    scope: env.shopifyScopes,
    redirect_uri: redirectUri,
    state,
  });

  return {
    authorizeUrl: `https://${cleanShop}/admin/oauth/authorize?${params.toString()}`,
    state,
    shopDomain: cleanShop,
  };
}

export async function completeShopifyOAuth(query: Record<string, string | undefined>): Promise<{
  shopDomain: string;
  scopes: string;
}> {
  const env = getAutomationEnv();
  if (!env.shopifyClientId || !env.shopifyClientSecret) {
    throw new Error('SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET must be set to finish OAuth.');
  }

  const { shop, code, state } = query;
  if (!shop || !code || !state) {
    throw new Error('Missing shop, code, or state in Shopify OAuth callback.');
  }
  if (!verifyShopifyOAuthHmac(query, env.shopifyClientSecret)) {
    throw new Error('Shopify OAuth HMAC verification failed.');
  }

  const stored = await dbGet<{ state: string; shop_domain: string; expires_at: string }>(
    `SELECT state, shop_domain, expires_at FROM shopify_oauth_states WHERE state = $1`,
    [state]
  );
  if (!stored || stored.shop_domain !== shop.toLowerCase()) {
    throw new Error('Invalid or mismatched Shopify OAuth state.');
  }
  if (new Date(stored.expires_at).getTime() < Date.now()) {
    throw new Error('Shopify OAuth state expired. Please restart OAuth connection.');
  }

  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.shopifyClientId,
      client_secret: env.shopifyClientSecret,
      code,
    }),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; scope?: string; error_description?: string };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || `Shopify OAuth token exchange failed (${tokenRes.status}).`);
  }

  const encrypted = encryptSecret(tokenJson.access_token);
  await dbRun(
    `DELETE FROM shopify_connections WHERE shop_domain = $1`,
    [shop.toLowerCase()]
  );
  await dbRun(
    `INSERT INTO shopify_connections (shop_domain, encrypted_access_token, scopes) VALUES ($1, $2, $3)`,
    [shop.toLowerCase(), encrypted, tokenJson.scope || '']
  );
  await dbRun(`DELETE FROM shopify_oauth_states WHERE state = $1`, [state]);

  await logAiActivity({
    actor: 'shopify_oauth',
    action: 'oauth_connected',
    status: 'success',
    summary: `Shopify store ${shop.toLowerCase()} connected via OAuth.`,
    details: { shopDomain: shop.toLowerCase(), scopes: tokenJson.scope || '' },
  });

  return { shopDomain: shop.toLowerCase(), scopes: tokenJson.scope || '' };
}

export async function shopifyGraphQL<T = Record<string, unknown>>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const auth = await getActiveShopifyCredentials();
  if (!auth.ok) {
    throw new Error(auth.error);
  }
  const env = getAutomationEnv();
  const url = `https://${auth.creds.shopDomain}/admin/api/${env.shopifyApiVersion}/graphql.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': auth.creds.accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    errors?: Array<{ message: string }> | string;
  };

  if (!res.ok) {
    throw new Error(`Shopify GraphQL HTTP ${res.status}: ${JSON.stringify(json.errors || json)}`);
  }
  if (json.errors) {
    const errText = Array.isArray(json.errors)
      ? json.errors.map((e) => e.message).join('; ')
      : String(json.errors);
    throw new Error(`Shopify GraphQL Error: ${errText}`);
  }
  if (!json.data) {
    throw new Error('Shopify GraphQL returned empty data.');
  }
  return json.data;
}

export async function testShopifyConnection(): Promise<{
  connected: boolean;
  shop?: { name: string; email: string; myshopifyDomain: string; primaryDomain?: { url: string } };
  missingEnv?: string[];
  error?: string;
}> {
  const auth = await getActiveShopifyCredentials();
  if (!auth.ok) {
    return { connected: false, missingEnv: auth.missingEnv, error: auth.error };
  }
  try {
    const data = await shopifyGraphQL<{
      shop: { name: string; email: string; myshopifyDomain: string; primaryDomain?: { url: string } };
    }>(`query { shop { name email myshopifyDomain primaryDomain { url } } }`);
    return { connected: true, shop: data.shop };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function fetchShopifyProducts(first = 25) {
  const data = await shopifyGraphQL<{
    products: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          handle: string;
          status: string;
          tags: string[];
          totalInventory: number;
          descriptionHtml: string;
          seo: { title: string | null; description: string | null };
          variants: {
            edges: Array<{
              node: {
                id: string;
                title: string;
                price: string;
                sku: string | null;
                inventoryQuantity: number | null;
                inventoryItem: { id: string } | null;
              };
            }>;
          };
          collections: {
            edges: Array<{ node: { id: string; title: string; handle: string } }>;
          };
          featuredImage: { url: string } | null;
        };
      }>;
    };
  }>(
    `query FetchProducts($first: Int!) {
      products(first: $first, sortKey: UPDATED_AT, reverse: true) {
        edges {
          node {
            id
            title
            handle
            status
            tags
            totalInventory
            descriptionHtml
            seo { title description }
            featuredImage { url }
            variants(first: 10) {
              edges {
                node {
                  id
                  title
                  price
                  sku
                  inventoryQuantity
                  inventoryItem { id }
                }
              }
            }
            collections(first: 5) {
              edges {
                node { id title handle }
              }
            }
          }
        }
      }
    }`,
    { first }
  );

  return data.products.edges.map((e) => ({
    id: e.node.id,
    title: e.node.title,
    handle: e.node.handle,
    status: e.node.status,
    tags: e.node.tags,
    totalInventory: e.node.totalInventory,
    descriptionHtml: e.node.descriptionHtml,
    seo: e.node.seo,
    featuredImage: e.node.featuredImage?.url || null,
    variants: e.node.variants.edges.map((v) => v.node),
    collections: e.node.collections.edges.map((c) => c.node),
  }));
}

export async function fetchShopifyOrders(first = 25, queryFilter?: string) {
  const data = await shopifyGraphQL<{
    orders: {
      edges: Array<{
        node: {
          id: string;
          legacyResourceId: string;
          name: string;
          createdAt: string;
          displayFinancialStatus: string;
          displayFulfillmentStatus: string;
          totalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
          subtotalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
          totalShippingPriceSet: { shopMoney: { amount: string; currencyCode: string } };
          customer: { firstName: string | null; lastName: string | null; email: string | null; phone: string | null } | null;
          shippingAddress: {
            address1: string | null;
            city: string | null;
            province: string | null;
            zip: string | null;
            country: string | null;
            phone: string | null;
          } | null;
          lineItems: {
            edges: Array<{ node: { title: string; quantity: number; variantTitle: string | null } }>;
          };
          fulfillments: Array<{
            status: string;
            trackingInfo: Array<{ number: string | null; company: string | null; url: string | null }>;
          }>;
        };
      }>;
    };
  }>(
    `query FetchOrders($first: Int!, $query: String) {
      orders(first: $first, sortKey: CREATED_AT, reverse: true, query: $query) {
        edges {
          node {
            id
            legacyResourceId
            name
            createdAt
            displayFinancialStatus
            displayFulfillmentStatus
            totalPriceSet { shopMoney { amount currencyCode } }
            subtotalPriceSet { shopMoney { amount currencyCode } }
            totalShippingPriceSet { shopMoney { amount currencyCode } }
            customer { firstName lastName email phone }
            shippingAddress { address1 city province zip country phone }
            lineItems(first: 15) {
              edges { node { title quantity variantTitle } }
            }
            fulfillments(first: 5) {
              status
              trackingInfo { number company url }
            }
          }
        }
      }
    }`,
    { first, query: queryFilter || null }
  );

  return data.orders.edges.map((e) => e.node);
}

export async function fetchShopifyOrderByNumericId(orderId: string | number) {
  const gid = String(orderId).startsWith('gid://') ? String(orderId) : `gid://shopify/Order/${orderId}`;
  const data = await shopifyGraphQL<{ order: Record<string, unknown> | null }>(
    `query FetchOrder($id: ID!) {
      order(id: $id) {
        id
        legacyResourceId
        name
        createdAt
        displayFinancialStatus
        displayFulfillmentStatus
        totalPriceSet { shopMoney { amount currencyCode } }
        subtotalPriceSet { shopMoney { amount currencyCode } }
        totalShippingPriceSet { shopMoney { amount currencyCode } }
        customer { firstName lastName email phone }
        shippingAddress { name address1 address2 city province zip country phone }
        lineItems(first: 20) {
          edges { node { title quantity variantTitle } }
        }
      }
    }`,
    { id: gid }
  );
  return data.order;
}

export async function createShopifyProductFromInput(input: {
  title: string;
  descriptionHtml: string;
  category?: string;
  tags?: string[] | string;
  price?: number | string;
  seoTitle?: string;
  seoDescription?: string;
  imageUrl?: string | null;
  variants?: Array<{ optionValue?: string; price?: number | string; sku?: string }>;
  checkDuplicate?: boolean;
}) {
  if (input.checkDuplicate !== false) {
    const existing = await shopifyGraphQL<{
      products: { edges: Array<{ node: { id: string; title: string; handle: string } }> };
    }>(`query CheckDup($q: String!) { products(first: 5, query: $q) { edges { node { id title handle } } } }`, {
      q: `title:"${input.title.replace(/"/g, '\\"')}"`,
    });
    const exact = existing.products.edges.find(
      (e) => e.node.title.trim().toLowerCase() === input.title.trim().toLowerCase()
    );
    if (exact) {
      return {
        duplicate: true,
        product: exact.node,
      };
    }
  }

  const tagList = Array.isArray(input.tags)
    ? input.tags
    : String(input.tags || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const created = await shopifyGraphQL<{
    productCreate: {
      product: { id: string; title: string; handle: string; status: string } | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(
    `mutation CreateProduct($input: ProductInput!, $media: [CreateMediaInput!]) {
      productCreate(input: $input, media: $media) {
        product { id title handle status }
        userErrors { field message }
      }
    }`,
    {
      input: {
        title: input.title,
        descriptionHtml: input.descriptionHtml,
        productType: input.category || 'Streetwear',
        vendor: 'NEXTWEAR',
        tags: tagList,
        status: 'DRAFT',
        seo: {
          title: input.seoTitle || input.title,
          description: input.seoDescription || '',
        },
      },
      media:
        input.imageUrl && /^https?:\/\//i.test(input.imageUrl)
          ? [{ originalSource: input.imageUrl, mediaContentType: 'IMAGE', alt: input.title }]
          : undefined,
    }
  );

  if (created.productCreate.userErrors?.length) {
    throw new Error(created.productCreate.userErrors.map((e) => e.message).join('; '));
  }
  const prod = created.productCreate.product;
  if (!prod) {
    throw new Error('Shopify productCreate returned null product.');
  }

  // Update variant pricing cleanly if variants supplied (without inventing inventory quantities!)
  const variantsInput =
    input.variants && input.variants.length > 0
      ? input.variants
      : [{ optionValue: 'M', price: input.price || 3490 }];

  const defaultQuery = await shopifyGraphQL<{
    product: {
      variants: { edges: Array<{ node: { id: string } }> };
      options: Array<{ id: string; name: string }>;
    } | null;
  }>(`query ProdVars($id: ID!) { product(id: $id) { options { id name } variants(first: 10) { edges { node { id } } } } }`, {
    id: prod.id,
  });

  const existingVarId = defaultQuery.product?.variants.edges[0]?.node.id;
  if (existingVarId && variantsInput[0]?.price !== undefined) {
    await shopifyGraphQL(
      `mutation UpdateFirstVar($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          userErrors { field message }
        }
      }`,
      {
        productId: prod.id,
        variants: [{ id: existingVarId, price: String(variantsInput[0].price) }],
      }
    );
  }

  return { duplicate: false, product: prod };
}

export async function updateShopifyProductFields(
  shopifyProductId: string,
  patch: { title?: string; descriptionHtml?: string; tags?: string[]; status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED' }
) {
  const gid = shopifyProductId.startsWith('gid://')
    ? shopifyProductId
    : `gid://shopify/Product/${shopifyProductId}`;

  const data = await shopifyGraphQL<{
    productUpdate: {
      product: { id: string; title: string; handle: string; status: string } | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(
    `mutation UpdateProduct($input: ProductInput!) {
      productUpdate(input: $input) {
        product { id title handle status }
        userErrors { field message }
      }
    }`,
    {
      input: {
        id: gid,
        ...(patch.title ? { title: patch.title } : {}),
        ...(patch.descriptionHtml ? { descriptionHtml: patch.descriptionHtml } : {}),
        ...(patch.tags ? { tags: patch.tags } : {}),
        ...(patch.status ? { status: patch.status } : {}),
      },
    }
  );
  if (data.productUpdate.userErrors?.length) {
    throw new Error(data.productUpdate.userErrors.map((e) => e.message).join('; '));
  }
  return data.productUpdate.product;
}

export async function publishShopifyProductToOnlineStore(shopifyProductId: string) {
  const gid = shopifyProductId.startsWith('gid://')
    ? shopifyProductId
    : `gid://shopify/Product/${shopifyProductId}`;

  // Set ACTIVE first
  await updateShopifyProductFields(gid, { status: 'ACTIVE' });

  const pubs = await shopifyGraphQL<{
    publications: { edges: Array<{ node: { id: string; name: string } }> };
  }>(`query { publications(first: 10) { edges { node { id name } } } }`);

  const onlineStore =
    pubs.publications.edges.find((p) => /online store/i.test(p.node.name))?.node ||
    pubs.publications.edges[0]?.node;

  if (!onlineStore) {
    throw new Error('No Shopify sales channel publications available to publish product.');
  }

  const res = await shopifyGraphQL<{
    publishablePublish: {
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(
    `mutation PublishProd($id: ID!, $input: [PublicationInput!]!) {
      publishablePublish(id: $id, input: $input) {
        userErrors { field message }
      }
    }`,
    {
      id: gid,
      input: [{ publicationId: onlineStore.id }],
    }
  );

  if (res.publishablePublish.userErrors?.length) {
    throw new Error(res.publishablePublish.userErrors.map((e) => e.message).join('; '));
  }

  return { published: true, channel: onlineStore.name, productId: gid };
}

export async function updateShopifyInventoryQuantity(params: {
  inventoryItemId: string;
  locationId?: string;
  quantity: number;
}) {
  let locId = params.locationId;
  if (!locId) {
    const locs = await shopifyGraphQL<{
      locations: { edges: Array<{ node: { id: string; name: string } }> };
    }>(`query { locations(first: 5) { edges { node { id name } } } }`);
    locId = locs.locations.edges[0]?.node.id;
  }
  if (!locId) {
    throw new Error('No Shopify inventory location found.');
  }

  const res = await shopifyGraphQL<{
    inventorySetQuantities: {
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(
    `mutation SetInventory($input: InventorySetQuantitiesInput!) {
      inventorySetQuantities(input: $input) {
        userErrors { field message }
      }
    }`,
    {
      input: {
        name: 'available',
        reason: 'correction',
        ignoreCompareQuantity: true,
        quantities: [
          {
            inventoryItemId: params.inventoryItemId,
            locationId: locId,
            quantity: Math.max(0, Math.round(params.quantity)),
          },
        ],
      },
    }
  );
  if (res.inventorySetQuantities.userErrors?.length) {
    throw new Error(res.inventorySetQuantities.userErrors.map((e) => e.message).join('; '));
  }
  return { updated: true, locationId: locId, quantity: Math.max(0, Math.round(params.quantity)) };
}

export async function listDrafts(limit = 50): Promise<ProductDraftRow[]> {
  return dbAll<ProductDraftRow>(
    `SELECT * FROM shopify_product_drafts ORDER BY id DESC LIMIT $1`,
    [limit]
  );
}

export async function pushDraftToShopify(draftUid: string) {
  const draft = await dbGet<ProductDraftRow>(
    `SELECT * FROM shopify_product_drafts WHERE draft_uid = $1`,
    [draftUid]
  );
  if (!draft) {
    throw new Error(`Draft ${draftUid} not found.`);
  }
  const variants = JSON.parse(draft.variants_json || '[]') as Array<{
    optionValue?: string;
    price?: number;
    sku?: string;
  }>;

  try {
    const result = await createShopifyProductFromInput({
      title: draft.title,
      descriptionHtml: draft.description_html,
      category: draft.category,
      tags: draft.tags,
      price: draft.price_inr,
      seoTitle: draft.seo_title,
      seoDescription: draft.seo_description,
      imageUrl: draft.image_url,
      variants,
      checkDuplicate: true,
    });

    await dbRun(
      `UPDATE shopify_product_drafts
       SET approval_status = 'synced_shopify', shopify_product_id = $1, shopify_handle = $2, last_error = NULL, updated_at = NOW()
       WHERE draft_uid = $3`,
      [result.product.id, result.product.handle, draftUid]
    );
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await dbRun(
      `UPDATE shopify_product_drafts SET last_error = $1, updated_at = NOW() WHERE draft_uid = $2`,
      [msg, draftUid]
    );
    throw err;
  }
}

export async function pushAllApprovedDraftsToShopify() {
  const approved = await dbAll<ProductDraftRow>(
    `SELECT * FROM shopify_product_drafts WHERE approval_status = 'approved' AND (shopify_product_id IS NULL OR shopify_product_id = '') ORDER BY id ASC`
  );
  const results: Array<{ draftUid: string; title: string; status: string; shopifyProductId?: string; duplicate?: boolean; error?: string }> = [];

  for (const draft of approved) {
    try {
      const res = await pushDraftToShopify(draft.draft_uid);
      results.push({
        draftUid: draft.draft_uid,
        title: draft.title,
        status: res.duplicate ? 'skipped_duplicate' : 'created',
        duplicate: res.duplicate,
        shopifyProductId: res.product.id,
      });
    } catch (err) {
      results.push({
        draftUid: draft.draft_uid,
        title: draft.title,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return results;
}
