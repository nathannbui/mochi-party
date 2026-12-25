// A video locked with a family code. The locked file sits on the public website: without the code it can't be watched.
// Layout: "MPL1", 16 bytes of salt, 12 bytes of IV, then the video encrypted with AES-256-GCM. The key is stretched
// from the code so that guessing codes against a downloaded copy is slow.
const MAGIC = new TextEncoder().encode('MPL1'), STRETCH = 600000;
// a typed code forgives capitals, spaces and dashes
export const tidyCode = code => String(code ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function keyFor(code, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(tidyCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: STRETCH }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function lock(bytes, code) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(code, salt), bytes));
  const out = new Uint8Array(32 + body.length);
  out.set(MAGIC); out.set(salt, 4); out.set(iv, 20); out.set(body, 32);
  return out;
}
// the original bytes back, or an error if the code is wrong or the file is damaged
export async function unlock(file, code) {
  const data = new Uint8Array(file);
  if (data.length < 48 || !MAGIC.every((b, i) => data[i] === b)) throw new Error('This is not a locked video.');
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(20, 32) }, await keyFor(code, data.subarray(4, 20)), data.subarray(32));
}
