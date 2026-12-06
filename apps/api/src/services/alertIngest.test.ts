import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/prisma.js", () => ({ prisma: {} }));
const { redactPayload } = await import("./alertIngest.js");

describe("redactPayload", () => {
  it("drops the passphrase and keeps everything else", () => {
    expect(redactPayload({ passphrase: "secret", strategy: "s", size: 1 })).toEqual({
      strategy: "s",
      size: 1
    });
  });

  it("passes non-object payloads through", () => {
    expect(redactPayload("text")).toBe("text");
    expect(redactPayload(null)).toBeNull();
  });
});
