import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key() {
  const raw = process.env.PII_ENCRYPTION_KEY ?? "";
  const isHex = /^[a-f0-9]{64}$/i.test(raw);
  const bytes = Buffer.from(raw, isHex ? "hex" : "base64");
  if (bytes.length !== 32 || (!isHex && bytes.toString("base64") !== raw)) {
    throw new Error("Invalid PII key configuration");
  }
  return bytes;
}
export function encryptPii(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    "v1",
    ...[iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")),
  ].join(".");
}
export function decryptPii(encoded: string) {
  const [version, iv, tag, data, ...extra] = encoded.split(".");
  if (version !== "v1" || !iv || !tag || data === undefined || extra.length)
    throw new Error("Invalid ciphertext");
  for (const field of [iv, tag, data]) {
    if (Buffer.from(field, "base64url").toString("base64url") !== field)
      throw new Error("Invalid ciphertext");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(),
    Buffer.from(iv, "base64url"),
    { authTagLength: 16 },
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
