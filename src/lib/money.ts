const money = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
export function formatMoney(value: string | bigint) {
  return money.format(BigInt(value));
}
export function parseMoney(value: string, allowZero = false): string {
  if (!/^\d{1,20}$/.test(value))
    throw new Error(
      "Masukkan Rupiah utuh, maksimal 20 digit, tanpa tanda titik atau koma.",
    );
  const amount = BigInt(value);
  if (allowZero ? amount < 0n : amount <= 0n)
    throw new Error("Nominal harus lebih besar dari nol.");
  return amount.toString();
}
export function percent(part: string, total: string): number {
  return BigInt(total) > 0n
    ? Number((BigInt(part) * 10000n) / BigInt(total)) / 100
    : 0;
}
