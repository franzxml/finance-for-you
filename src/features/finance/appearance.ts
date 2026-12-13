export const financeIcons = [
  "home",
  "education",
  "plane",
  "laptop",
  "heart",
  "shopping",
  "car",
  "cart",
  "food",
  "briefcase",
  "coins",
  "wallet",
  "cash",
  "bank",
  "card",
  "savings",
  "tag",
] as const;

export const financeColors = [
  "green",
  "blue",
  "purple",
  "pink",
  "orange",
  "yellow",
  "teal",
  "gray",
] as const;

export type FinanceIcon = (typeof financeIcons)[number];
export type FinanceColor = (typeof financeColors)[number];
