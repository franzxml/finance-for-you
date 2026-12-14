import { currencyDisplay, locale, messages } from "./i18n";
const money = new Intl.NumberFormat(locale, {
  style: "currency",
  currency: "IDR",
  currencyDisplay,
  maximumFractionDigits: 0,
});
export function formatMoney(value: string | bigint) {
  return money.format(BigInt(value));
}
export function parseMoney(value: string, allowZero = false): string {
  if (!/^\d{1,20}$/.test(value))
    throw new Error(messages.enterWholeRupiahUsingUp);
  const amount = BigInt(value);
  if (allowZero ? amount < 0n : amount <= 0n)
    throw new Error(messages.theAmountMustBeGreater);
  return amount.toString();
}
export function percent(part: string, total: string): number {
  return BigInt(total) > 0n
    ? Number((BigInt(part) * 10000n) / BigInt(total)) / 100
    : 0;
}
