import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { openToken, sealToken } from "./crypto";

const k = randomBytes(32).toString("base64");
const token = "access-sandbox-de3ce8ef-33f8-452c-a685-8671031fc0f6";

describe("stored bank tokens", () => {
  it("round-trips and never stores the token in the clear", () => {
    const sealed = sealToken(token, k);
    expect(sealed).not.toContain("access-sandbox");
    expect(openToken(sealed, k)).toBe(token);
  });

  it("encrypts the same token differently each time", () => {
    expect(sealToken(token, k)).not.toBe(sealToken(token, k));
  });

  it("refuses the wrong key or a tampered value", () => {
    const sealed = sealToken(token, k);
    expect(() => openToken(sealed, randomBytes(32).toString("base64"))).toThrow();
    const [v, iv, tag, body] = sealed.split(".");
    const flipped = (body[0] === "A" ? "B" : "A") + body.slice(1);
    expect(() => openToken([v, iv, tag, flipped].join("."), k)).toThrow();
  });

  it("refuses a missing or short key", () => {
    expect(() => sealToken(token, "")).toThrow(/PLAID_TOKEN_KEY/);
    expect(() => sealToken(token, randomBytes(16).toString("base64"))).toThrow(/PLAID_TOKEN_KEY/);
  });
});
