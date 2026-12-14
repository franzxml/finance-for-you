import { english as messages } from "./en";

export { messages };
export const language: "id" | "en" = "en";
export const locale = "en-GB";
export const currencyDisplay: "symbol" | "code" = "code";

export function formatMessage(
  message: string,
  values: Readonly<Record<string, string | number>>,
) {
  return message.replace(/\{([a-z]+)\}/gi, (placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing message value: ${placeholder}`);
    }
    return String(value);
  });
}
