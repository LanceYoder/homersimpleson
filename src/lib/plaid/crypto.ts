import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Plaid access tokens give standing read access to a bank account, so they
 * are stored encrypted (AES-256-GCM). The key lives only in the environment
 * (PLAID_TOKEN_KEY, 32 random bytes as base64), never in the database, so a
 * copy of the database alone cannot be used to read anyone's bank.
 */

function key(raw = process.env.PLAID_TOKEN_KEY): Buffer {
  const k = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (k.length !== 32) throw new Error("PLAID_TOKEN_KEY must be 32 bytes, base64-encoded");
  return k;
}

/** "v1.<iv>.<tag>.<ciphertext>", all base64url. */
export function sealToken(token: string, raw?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(raw), iv);
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), body].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function openToken(sealed: string, raw?: string): string {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("Unrecognised stored token");
  const decipher = createDecipheriv("aes-256-gcm", key(raw), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}
