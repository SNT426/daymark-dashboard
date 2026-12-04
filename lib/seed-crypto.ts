// The public login hash is a verifier. The seed key requires the original login.
async function deriveKey(login: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(login),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function sealSeed(login: string, json: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await deriveKey(login, salt),
    new TextEncoder().encode(json)
  );
  const bytes = new Uint8Array(28 + encrypted.byteLength);
  bytes.set(salt);
  bytes.set(iv, 16);
  bytes.set(new Uint8Array(encrypted), 28);
  return btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join(""));
}

export async function openSeed(
  login: string,
  sealed: string
): Promise<unknown> {
  const bytes = Uint8Array.from(atob(sealed), (ch) => ch.charCodeAt(0));
  const key = await deriveKey(login, bytes.slice(0, 16));
  const json = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(16, 28) },
    key,
    bytes.slice(28)
  );
  return JSON.parse(new TextDecoder().decode(json));
}
