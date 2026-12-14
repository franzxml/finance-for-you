import { messages } from "../../lib/i18n";
import {
  Banknote,
  BriefcaseBusiness,
  Building2,
  CarFront,
  Database,
  CreditCard,
  GraduationCap,
  Heart,
  House,
  Laptop,
  PiggyBank,
  Plane,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Utensils,
  Wallet,
} from "lucide-react";
import type { FinanceColor, FinanceIcon } from "./appearance";
import type { CategoryView, WalletView } from "./types";

export const iconOptions = {
  home: { icon: House, label: messages.home },
  education: { icon: GraduationCap, label: messages.education },
  plane: { icon: Plane, label: messages.plane },
  laptop: { icon: Laptop, label: "Laptop" },
  heart: { icon: Heart, label: messages.heart },
  shopping: { icon: ShoppingBag, label: messages.shoppingBag },
  car: { icon: CarFront, label: messages.car },
  cart: { icon: ShoppingCart, label: messages.shoppingBasket },
  food: { icon: Utensils, label: messages.food },
  briefcase: { icon: BriefcaseBusiness, label: messages.work },
  coins: { icon: Database, label: messages.coins },
  wallet: { icon: Wallet, label: messages.walletIcon },
  cash: { icon: Banknote, label: messages.cash },
  bank: { icon: Building2, label: "Bank" },
  card: { icon: CreditCard, label: messages.card },
  savings: { icon: PiggyBank, label: messages.savings },
  tag: { icon: Tag, label: "Label" },
} satisfies Record<FinanceIcon, { icon: typeof House; label: string }>;

export const colorLabels: Record<FinanceColor, string> = {
  green: messages.green,
  blue: messages.blue,
  purple: messages.purple,
  pink: messages.pink,
  orange: messages.orange,
  yellow: messages.yellow,
  teal: messages.teal,
  gray: messages.grey,
};

export const walletAppearance: Record<
  WalletView["kind"],
  { icon: FinanceIcon; color: FinanceColor }
> = {
  cash: { icon: "cash", color: "yellow" },
  bank: { icon: "bank", color: "blue" },
  ewallet: { icon: "card", color: "purple" },
  savings: { icon: "savings", color: "teal" },
  other: { icon: "wallet", color: "gray" },
};

export const categoryAppearance: Record<
  CategoryView["kind"],
  { icon: FinanceIcon; color: FinanceColor }
> = {
  expense: { icon: "cart", color: "blue" },
  income: { icon: "coins", color: "yellow" },
};

export function AppearanceIcon({
  name,
  size = 22,
}: {
  name: FinanceIcon;
  size?: number;
}) {
  const { icon: Icon } = iconOptions[name];
  return <Icon size={size} aria-hidden="true" />;
}
