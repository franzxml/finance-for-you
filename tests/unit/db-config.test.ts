import { describe, expect, it } from "vitest";
import {
  assertTestDatabase,
  connectionOptions,
  migrationUrl,
  parseDatabaseUrl,
  testDatabaseName,
} from "../../src/lib/db/config";

import { messages } from "../../src/lib/i18n";

const direct =
  "postgresql://example-user:example-password@ep-example.ap-southeast-1.aws.neon.tech/finance_for_you?sslmode=verify-full";
const pooled = direct.replace("ep-example.", "ep-example-pooler.");

describe("konfigurasi koneksi database", () => {
  it("memakai pool kecil, timeout, dan channel binding", () => {
    expect(connectionOptions(pooled)).toMatchObject({
      max: 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      enableChannelBinding: true,
    });
    expect(parseDatabaseUrl(pooled)).toMatchObject({
      database: "finance_for_you",
      neon: true,
      pooled: true,
    });
  });
  it.each([
    undefined,
    "",
    "rahasia",
    "https://example.com/db",
    "postgresql://localhost/",
    "postgresql://localhost/%ZZ",
  ])("menolak URL tidak valid tanpa membocorkan masukan (%#)", (value) => {
    expect(() => connectionOptions(value)).toThrow(/DATABASE_URL/);
    try {
      connectionOptions(value);
    } catch (error) {
      expect((error as Error).message).not.toContain("rahasia");
    }
  });
  it.each(["require", "disable", "no-verify", "verify-ca"])(
    "menolak TLS Neon yang bukan verify-full: %s",
    (mode) => {
      expect(() =>
        connectionOptions(direct.replace("verify-full", mode)),
      ).toThrow("sslmode=verify-full");
    },
  );
  it("mengenali Neon melalui parameter host dan menolak parameter duplikat", () => {
    expect(() =>
      connectionOptions("postgresql:///finance_for_you?host=ep-test.neon.tech"),
    ).toThrow("verify-full");
    expect(() => connectionOptions(`${direct}&sslmode=disable`)).toThrow(
      "valid",
    );
  });
  it("mempertahankan koneksi PostgreSQL lokal melalui socket", () => {
    expect(
      parseDatabaseUrl("postgresql:///finance_for_you?host=/tmp"),
    ).toMatchObject({
      database: "finance_for_you",
      neon: false,
      pooled: false,
    });
  });
  it("memilih URL migrasi langsung dan menolak pooled maupun target berbeda", () => {
    expect(
      migrationUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct }),
    ).toBe(direct);
    expect(migrationUrl({ DATABASE_URL: direct })).toBe(direct);
    expect(() => migrationUrl({ DATABASE_URL: pooled })).toThrow(
      messages.migrationsRequireDatabaseUrlUnpooled,
    );
    expect(() =>
      migrationUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: pooled }),
    ).toThrow(messages.migrationsRequireDatabaseUrlUnpooled);
    expect(() =>
      migrationUrl({
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: direct.replace("/finance_for_you?", "/other?"),
      }),
    ).toThrow(messages.databaseUrlUnpooledMustPoint);
    expect(() =>
      migrationUrl({
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: direct.replace("ep-example.", "ep-other."),
      }),
    ).toThrow(messages.databaseUrlUnpooledMustPoint);
  });
  it("mengizinkan database uji khusus dan menolak alias pooled operasional", () => {
    expect(
      testDatabaseName(
        direct.replace("/finance_for_you?", "/finance_for_you_test_neon?"),
        pooled,
      ),
    ).toBe("finance_for_you_test_neon");
    expect(() => testDatabaseName(direct)).toThrow(
      messages.testsRefusedUseAFinance,
    );
    const test = direct.replace(
      "/finance_for_you?",
      "/finance_for_you_test_neon?",
    );
    expect(() =>
      testDatabaseName(test, test.replace("ep-example.", "ep-example-pooler.")),
    ).toThrow(messages.testsRefusedUseAFinance);
  });
  it("memeriksa identitas database aktual sebelum perubahan pengujian", async () => {
    const client = {
      query: async () => ({ rows: [{ database: "finance_for_you" }] }),
    };
    await expect(
      assertTestDatabase(client, "finance_for_you_test_neon"),
    ).rejects.toThrow(messages.testsRefusedTheConnectedDatabase);
    await expect(assertTestDatabase(client, "finance_for_you")).rejects.toThrow(
      messages.testsRefusedTheConnectedDatabase,
    );
    await expect(
      assertTestDatabase(
        {
          query: async () => ({
            rows: [{ database: "finance_for_you_test_neon" }],
          }),
        },
        "finance_for_you_test_neon",
      ),
    ).resolves.toBeUndefined();
  });
});
