import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENCRYPTED_FORMAT, ENCRYPTED_VERSION, PBKDF2_ITERATIONS,
  bytesToBase64, base64ToBytes, encryptBackup, decryptBackup, isEncryptedBackup, validateNewPassphrase,
} from '../src/backup-crypto.js';

test('base64 helpers round-trip arbitrary bytes', () => {
  const bytes = new Uint8Array([0, 1, 2, 127, 128, 255, 42]);
  const text = bytesToBase64(bytes);
  assert.equal(typeof text, 'string');
  assert.deepEqual([...base64ToBytes(text)], [...bytes]);
  assert.throws(() => base64ToBytes('***not-base64***'), /Not a valid encrypted backup/);
});

test('encrypted backup round-trips and envelope hides the plaintext', async () => {
  const plain = JSON.stringify({ company: { name: 'Secret Practice Co' }, invoices: [{ id: 'i1' }] });
  const envelopeText = await encryptBackup(plain, 'correct horse battery');
  const env = JSON.parse(envelopeText);
  assert.equal(env.format, ENCRYPTED_FORMAT);
  assert.equal(env.version, ENCRYPTED_VERSION);
  assert.equal(env.kdf.name, 'PBKDF2');
  assert.equal(env.kdf.hash, 'SHA-256');
  assert.equal(env.kdf.iterations, PBKDF2_ITERATIONS);
  assert.ok(env.kdf.iterations >= 100000);
  assert.equal(env.cipher.name, 'AES-GCM');
  assert.ok(env.kdf.salt && env.cipher.iv && env.ciphertext);
  assert.ok(!envelopeText.includes('Secret Practice Co'));
  assert.equal(isEncryptedBackup(envelopeText), true);
  assert.equal(isEncryptedBackup(plain), false);
  assert.equal(isEncryptedBackup('{oops'), false);
  assert.equal(isEncryptedBackup('[]'), false);
  assert.equal(await decryptBackup(envelopeText, 'correct horse battery'), plain);
});

test('encryption uses a fresh salt and IV each time', async () => {
  const plain = '{"company":{"name":"Same"}}';
  const a = JSON.parse(await encryptBackup(plain, 'passphrase-one'));
  const b = JSON.parse(await encryptBackup(plain, 'passphrase-one'));
  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.notEqual(a.cipher.iv, b.cipher.iv);
  assert.notEqual(a.ciphertext, b.ciphertext);
  assert.equal(await decryptBackup(JSON.stringify(a), 'passphrase-one'), plain);
  assert.equal(await decryptBackup(JSON.stringify(b), 'passphrase-one'), plain);
});

test('wrong passphrase and tampered ciphertext fail with a clear message', async () => {
  const envelopeText = await encryptBackup('{"company":{"name":"Tamper test"}}', 'right-passphrase');
  await assert.rejects(() => decryptBackup(envelopeText, 'wrong-passphrase'), /Could not decrypt backup/);
  const tampered = JSON.parse(envelopeText);
  const bytes = base64ToBytes(tampered.ciphertext);
  bytes[bytes.length - 1] ^= 1;
  tampered.ciphertext = bytesToBase64(bytes);
  await assert.rejects(() => decryptBackup(JSON.stringify(tampered), 'right-passphrase'), /Could not decrypt backup/);
  const mutatedIv = JSON.parse(envelopeText);
  const iv = base64ToBytes(mutatedIv.cipher.iv);
  iv[0] ^= 1;
  mutatedIv.cipher.iv = bytesToBase64(iv);
  await assert.rejects(() => decryptBackup(JSON.stringify(mutatedIv), 'right-passphrase'), /Could not decrypt backup/);
});

test('short passphrases, empty data and malformed envelopes are rejected', async () => {
  assert.throws(() => validateNewPassphrase('short'), /at least 8 characters/);
  assert.equal(validateNewPassphrase('longenough'), 'longenough');
  await assert.rejects(() => encryptBackup('{}', 'short'), /at least 8 characters/);
  await assert.rejects(() => encryptBackup('   ', 'longenough'), /no backup data/i);
  await assert.rejects(() => decryptBackup('not json', 'longenough'), /Not a valid encrypted TaxPractice backup/);
  await assert.rejects(() => decryptBackup(JSON.stringify({ format: ENCRYPTED_FORMAT, version: ENCRYPTED_VERSION }), 'longenough'), /Not a valid encrypted TaxPractice backup/);
  const good = JSON.parse(await encryptBackup('{"company":{}}', 'longenough'));
  for (const mutate of [
    (e) => { e.kdf.iterations = 10; },
    (e) => { e.kdf.iterations = 9999999; },
    (e) => { e.kdf.name = 'scrypt'; },
    (e) => { e.cipher.name = 'AES-CBC'; },
    (e) => { e.kdf.salt = 'AAAA'; },
    (e) => { e.cipher.iv = 'AAAA'; },
    (e) => { e.ciphertext = ''; },
  ]) {
    const copy = JSON.parse(JSON.stringify(good));
    mutate(copy);
    await assert.rejects(() => decryptBackup(JSON.stringify(copy), 'longenough'));
  }
  await assert.rejects(() => decryptBackup(JSON.stringify(good), ''), /Enter the backup passphrase/);
});

test('unicode passphrases and content survive encryption', async () => {
  const plain = JSON.stringify({ note: '₹25,000 — नमस्ते — café' });
  const env = await encryptBackup(plain, 'पासवर्ड-१२३-🔐');
  assert.equal(await decryptBackup(env, 'पासवर्ड-१२३-🔐'), plain);
});
