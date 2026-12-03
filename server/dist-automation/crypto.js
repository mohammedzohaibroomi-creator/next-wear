import crypto from 'node:crypto';
import { getAutomationEnv } from './config.js';
function getAesKey() {
    const env = getAutomationEnv();
    const material = env.encryptionSecret || process.env.JWT_SECRET || 'nextwear-ephemeral-dev-key-set-ENCRYPTION_SECRET';
    return crypto.createHash('sha256').update(material).digest();
}
export function encryptSecret(plaintext) {
    const key = getAesKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}
export function decryptSecret(payload) {
    const parts = payload.split(':');
    if (parts.length !== 3) {
        throw new Error('Malformed encrypted payload');
    }
    const [ivHex, tagHex, dataHex] = parts;
    const key = getAesKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
}
export function verifyShopifyWebhookHmac(rawBody, hmacHeader) {
    const secret = getAutomationEnv().shopifyWebhookSecret;
    if (!secret || !hmacHeader)
        return false;
    const digest = crypto
        .createHmac('sha256', secret)
        .update(rawBody)
        .digest('base64');
    const a = Buffer.from(digest, 'utf8');
    const b = Buffer.from(hmacHeader.trim(), 'utf8');
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
export function verifyShopifyOAuthHmac(query, clientSecret) {
    const provided = query.hmac;
    if (!provided || !clientSecret)
        return false;
    const message = Object.keys(query)
        .filter((k) => k !== 'hmac' && k !== 'signature' && query[k] !== undefined)
        .sort()
        .map((k) => `${k}=${query[k]}`)
        .join('&');
    const digest = crypto.createHmac('sha256', clientSecret).update(message).digest('hex');
    const a = Buffer.from(digest, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
export function verifyMetaWebhookSignature(rawBody, sigHeader) {
    const appSecret = getAutomationEnv().metaAppSecret;
    if (!appSecret)
        return true; // Only strictly enforced when META_APP_SECRET is configured
    if (!sigHeader || !sigHeader.startsWith('sha256='))
        return false;
    const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(sigHeader.trim(), 'utf8');
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
export function redactSecrets(input) {
    if (typeof input === 'string') {
        const env = getAutomationEnv();
        let out = input;
        for (const secret of [
            env.geminiApiKey,
            env.shopifyAdminAccessToken,
            env.shopifyClientSecret,
            env.shopifyWebhookSecret,
            env.whatsappAccessToken,
            env.databaseUrl,
            env.encryptionSecret,
        ]) {
            if (secret && secret.length > 4) {
                out = out.split(secret).join('[REDACTED]');
            }
        }
        return out;
    }
    if (Array.isArray(input)) {
        return input.map((v) => redactSecrets(v));
    }
    if (input && typeof input === 'object') {
        const clean = {};
        for (const [k, v] of Object.entries(input)) {
            if (/token|secret|password|apikey|api_key|authorization/i.test(k)) {
                clean[k] = '[REDACTED]';
            }
            else {
                clean[k] = redactSecrets(v);
            }
        }
        return clean;
    }
    return input;
}
//# sourceMappingURL=crypto.js.map