import crypto from 'crypto';

const MASTER_SEED =
  process.env.KENY_DATA_ENCRYPTION_KEY ||
  process.env.JWT_SECRET ||
  'keny_dev_aes256_master_secret_2026';

const AES_KEY = crypto.scryptSync(MASTER_SEED, 'pollos-keny-pii-salt-v1', 32);
const HMAC_KEY = crypto.scryptSync(MASTER_SEED, 'pollos-keny-hmac-salt-v1', 32);
const CIPHER_PREFIX = 'enc:v1:';

export function encryptPii(plaintext: string): string {
  const clean = (plaintext || '').trim();
  if (!clean) return '';
  if (clean.startsWith(CIPHER_PREFIX)) return clean;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${CIPHER_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptPii(payload?: string | null): string {
  if (!payload) return '';
  if (!payload.startsWith(CIPHER_PREFIX)) {
    return payload;
  }

  try {
    const body = payload.slice(CIPHER_PREFIX.length);
    const [ivB64, tagB64, cipherB64] = body.split(':');
    if (!ivB64 || !tagB64 || !cipherB64) return '';

    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const encrypted = Buffer.from(cipherB64, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function blindIndex(value: string): string {
  return crypto
    .createHmac('sha256', HMAC_KEY)
    .update(value.trim().toLowerCase())
    .digest('hex');
}
