import { describe, expect, it } from "vitest";
import {
  buildWhatsAppLink,
  formatDate,
  formatINR,
  nearestColorName,
  statusBadgeClass,
  statusLabel,
  WHATSAPP_NUMBER,
} from "../format";

describe("format utilities", () => {
  it("formats Indian Rupee currency cleanly", () => {
    expect(formatINR(3499)).toBe("₹3,499");
    expect(formatINR(125000)).toBe("₹1,25,000");
    expect(formatINR(undefined)).toBe("₹0");
  });

  it("formats status labels to Title Case", () => {
    expect(statusLabel("preorder_waiting")).toBe("Preorder Waiting");
    expect(statusLabel("pending_payment")).toBe("Pending Payment");
    expect(statusLabel("dispatched")).toBe("Dispatched");
  });

  it("returns distinct badge classes per lifecycle stage", () => {
    expect(statusBadgeClass("delivered")).toContain("emerald");
    expect(statusBadgeClass("dispatched")).toContain("sky");
    expect(statusBadgeClass("preorder_waiting")).toContain("amber");
    expect(statusBadgeClass("cancelled")).toContain("rose");
    expect(statusBadgeClass("unknown")).toContain("stone");
  });

  it("builds URL-encoded WhatsApp click-to-chat links", () => {
    const url = buildWhatsAppLink("Hi House of Midhuna & Co!");
    expect(url).toContain(`phone=${WHATSAPP_NUMBER}`);
    expect(url).toContain("Hi%20House%20of%20Midhuna%20%26%20Co!");
  });

  it("formats ISO dates and handles empty values gracefully", () => {
    expect(formatDate("")).toBe("");
    expect(formatDate("2026-12-30T10:00:00Z")).toContain("2026");
  });

  it("maps picked hex colors to the nearest readable color name", () => {
    expect(nearestColorName("#79152a")).toBe("Wine");
    expect(nearestColorName("#2bd891")).toBe("Mint Green");
    expect(nearestColorName("#092f19")).toBe("Bottle Green");
    expect(nearestColorName("#059669")).toBe("Emerald Green");
  });
});
