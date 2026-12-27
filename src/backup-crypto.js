// Optional passphrase-encrypted backup using only browser WebCrypto
// (PBKDF2-SHA-256 + AES-GCM-256). The passphrase never leaves the page and is
// not stored anywhere; losing it means the backup cannot be restored.

export const ENCRYPTED_FORMAT = 'taxpractice-encrypted-backup';
export const ENCRYPTED_VERSION = 1;
export const PBKDF2_ITERATIONS = 210000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MIN_PASSPHRASE = 8;
const MAX_ITERATIONS = 2000000;

function encoder() { return new TextEncoder(); }
function decoder() { return new TextDecoder(); }

function subtleCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) throw new Error('Backup encryption is not available in this browser');
  return c;
}

export function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i += 1) binary += String.fromCharCode(arr[i]);
  return btoa(binary);
}

export function base64ToBytes(text) {
  let binary;
  try {
    binary = atob(String(text || ''));
  } catch {
    throw new Error('Not a valid encrypted backup file');
  }
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function additionalData() {
  return encoder().encode(`${ENCRYPTED_FORMAT}:${ENCRYPTED_VERSION}`);
}

async function deriveKey(passphrase, salt, iterations, usage) {
  const subtle = subtleCrypto().subtle;
  const base = await subtle.importKey('raw', encoder().encode(String(passphrase)), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export function validateNewPassphrase(passphrase) {
  const value = String(passphrase ?? '');
  if (value.length < MIN_PASSPHRASE) {
    throw new Error(`Use a passphrase of at least ${MIN_PASSPHRASE} characters`);
  }
  return value;
}

export async function encryptBackup(plainText, passphrase) {
  const text = String(plainText ?? '');
  if (!text.trim()) throw new Error('There is no backup data to encrypt');
  const pass = validateNewPassphrase(passphrase);
  const cryptoApi = subtleCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = cryptoApi.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(pass, salt, PBKDF2_ITERATIONS, 'encrypt');
  const encrypted = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: additionalData() },
    key,
    encoder().encode(text),
  );
  return JSON.stringify({
    format: ENCRYPTED_FORMAT,
    version: ENCRYPTED_VERSION,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: bytesToBase64(salt) },
    cipher: { name: 'AES-GCM', iv: bytesToBase64(iv) },
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  }, null, 2);
}

function parseEnvelope(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text || ''));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (parsed.format !== ENCRYPTED_FORMAT || parsed.version !== ENCRYPTED_VERSION) return null;
  return parsed;
}

export function isEncryptedBackup(text) {
  const env = parseEnvelope(text);
  return Boolean(env && env.kdf && env.cipher && typeof env.ciphertext === 'string');
}

export async function decryptBackup(envelopeText, passphrase) {
  const env = parseEnvelope(envelopeText);
  if (!env) throw new Error('Not a valid encrypted TaxPractice backup file');
  const pass = String(passphrase ?? '');
  if (!pass) throw new Error('Enter the backup passphrase to decrypt this backup');
  const iterations = Number(env.kdf?.iterations);
  if (!Number.isInteger(iterations) || iterations < 10000 || iterations > MAX_ITERATIONS) {
    throw new Error('Not a valid encrypted TaxPractice backup file');
  }
  if (env.kdf?.name !== 'PBKDF2' || env.kdf?.hash !== 'SHA-256') {
    throw new Error('This encrypted backup uses an unsupported key derivation method');
  }
  if (env.cipher?.name !== 'AES-GCM') {
    throw new Error('This encrypted backup uses an unsupported cipher');
  }
  const salt = base64ToBytes(env.kdf.salt);
  const iv = base64ToBytes(env.cipher.iv);
  const cipher = base64ToBytes(env.ciphertext);
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || !cipher.length) {
    throw new Error('Not a valid encrypted TaxPractice backup file');
  }
  const key = await deriveKey(pass, salt, iterations, 'decrypt');
  try {
    const decrypted = await subtleCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: additionalData() },
      key,
      cipher,
    );
    return decoder().decode(decrypted);
  } catch {
    throw new Error('Could not decrypt backup — check the passphrase and try again');
  }
}
