import { describe, expect, it } from "vitest";
import {
  displayDate,
  isTimezone,
  localInput,
  localToDate,
  periodRange,
} from "../../src/lib/dates";
import { language, messages } from "../../src/lib/i18n";

describe("waktu dan periode", () => {
  it("mengubah Jakarta ke UTC dan kembali tanpa pergeseran", () => {
    const date = localToDate("2026-11-15T00:15", "Asia/Jakarta");
    expect(date.toISOString()).toBe("2026-11-14T17:15:00.000Z");
    expect(localInput(date, "Asia/Jakarta")).toBe("2026-11-15T00:15");
  });
  it("formats the local date and time for the selected edition", () => {
    expect(displayDate("2026-12-13T07:30:00Z", "Asia/Jakarta")).toBe(
      language === "en" ? "13 Dec 2026, 14:30" : "13 Des 2026, 14.30",
    );
  });
  it("membentuk minggu mulai Senin, terlepas dari zona server", () => {
    const range = periodRange(
      "week",
      "2026-11-15",
      undefined,
      undefined,
      "Asia/Jakarta",
    );
    expect(range.start).toBe("2026-11-09");
    expect(range.end).toBe("2026-11-15");
    expect(range.from.toISOString()).toBe("2026-11-08T17:00:00.000Z");
  });
  it("menangani bulan kabisat dan tahun", () => {
    expect(
      periodRange("month", "2024-02-20", undefined, undefined, "Asia/Jayapura")
        .end,
    ).toBe("2024-02-29");
    const year = periodRange("year", "2026-11-15", undefined, undefined, "UTC");
    expect(year.start).toBe("2026-01-01");
    expect(year.end).toBe("2026-12-31");
    expect(year.bucket).toBe("month");
  });
  it("rentang tanggal mencakup seluruh hari terakhir", () => {
    const range = periodRange(
      "custom",
      undefined,
      "2026-11-01",
      "2026-11-15",
      "Asia/Jakarta",
    );
    expect(range.to.toISOString()).toBe("2026-11-15T17:00:00.000Z");
  });
  it("menolak tanggal, zona, dan rentang tidak valid", () => {
    expect(() => localToDate("2026-02-30T12:00", "Asia/Jakarta")).toThrow();
    expect(() => localToDate("2026-03-08T02:30", "America/New_York")).toThrow();
    expect(isTimezone("Mars/Base")).toBe(false);
    expect(() =>
      periodRange("month", "2026-02-30", undefined, undefined, "UTC"),
    ).toThrow(messages.invalidReferenceDate);
    expect(() =>
      periodRange("custom", undefined, "2026-02-30", "2026-03-01", "UTC"),
    ).toThrow();
    expect(() =>
      periodRange("custom", undefined, "2026-11-16", "2026-11-15", "UTC"),
    ).toThrow();
  });
});
