export interface EncryptedBackupEnvelope {
  app: "MoneyLive";
  schemaVersion: number;
  encrypted: true;
  algorithm: "AES-GCM-256";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

const PBKDF2_ITERATIONS = 250_000;

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error("Web Crypto API (AES-GCM) is unavailable in this environment.");
  }
  return cryptoObj.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    usage
  );
}

export function isEncryptedEnvelope(obj: unknown): obj is EncryptedBackupEnvelope {
  if (!obj || typeof obj !== "object") return false;
  const rec = obj as Record<string, unknown>;
  return (
    rec.app === "MoneyLive" &&
    rec.encrypted === true &&
    rec.algorithm === "AES-GCM-256" &&
    typeof rec.salt === "string" &&
    typeof rec.iv === "string" &&
    typeof rec.ciphertext === "string"
  );
}

export async function encryptBackupJson(
  plaintextJson: string,
  password: string,
  schemaVersion = 1
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 4) {
    throw new Error("Encryption password must be at least 4 characters.");
  }
  const subtle = getSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, PBKDF2_ITERATIONS, ["encrypt"]);
  const encoded = new TextEncoder().encode(plaintextJson);
  const cipherBuffer = await subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    encoded
  );

  return {
    app: "MoneyLive",
    schemaVersion,
    encrypted: true,
    algorithm: "AES-GCM-256",
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: new Date().toISOString(),
  };
}

export async function decryptBackupJson(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<string> {
  if (!password) {
    throw new Error("Backup encryption password is required.");
  }
  try {
    const subtle = getSubtle();
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const iterations =
      typeof envelope.iterations === "number" && envelope.iterations >= 10000
        ? envelope.iterations
        : PBKDF2_ITERATIONS;

    const key = await deriveAesKey(password, salt, iterations, ["decrypt"]);
    const plainBuffer = await subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error(
      "Wrong encryption password or corrupted encrypted backup. Encrypted backups cannot be recovered without the exact password."
    );
  }
}
