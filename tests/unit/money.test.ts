import { describe, expect, it } from "vitest";
import { language } from "../../src/lib/i18n";
import { formatMoney, parseMoney, percent } from "../../src/lib/money";
import { transactionInput } from "../../src/lib/validation";

describe("nominal Rupiah", () => {
  it("mempertahankan presisi di atas batas Number", () => {
    expect(parseMoney("99999999999999999999")).toBe("99999999999999999999");
    expect(formatMoney("9007199254740993")).toBe(
      language === "en"
        ? "IDR\u00a09,007,199,254,740,993"
        : "Rp\u00a09.007.199.254.740.993",
    );
    expect(parseMoney("000120")).toBe("120");
  });
  it.each([
    "0",
    "-1",
    "1.5",
    "1,5",
    "1.000",
    "NaN",
    "Infinity",
    "1e3",
    "",
    "100000000000000000000",
  ])("menolak nominal %s", (value) =>
    expect(() => parseMoney(value)).toThrow(),
  );
  it("menerima nol hanya untuk saldo awal", () => {
    expect(parseMoney("0", true)).toBe("0");
    expect(percent("1", "3")).toBe(33.33);
    expect(percent("0", "0")).toBe(0);
  });
  it("menolak transfer ke kantong yang sama", () => {
    const id = "d5a49a1f-1cab-4b70-905b-9b4a92065491";
    const result = transactionInput.safeParse({
      kind: "transfer",
      amount: "1000",
      sourceId: id,
      destinationId: id,
      categoryId: null,
      occurredAt: "2026-01-01T10:00",
      note: "",
    });
    expect(result.success).toBe(false);
  });
});
