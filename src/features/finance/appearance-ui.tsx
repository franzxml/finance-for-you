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
  home: { icon: House, label: "Rumah" },
  education: { icon: GraduationCap, label: "Pendidikan" },
  plane: { icon: Plane, label: "Pesawat" },
  laptop: { icon: Laptop, label: "Laptop" },
  heart: { icon: Heart, label: "Hati" },
  shopping: { icon: ShoppingBag, label: "Tas belanja" },
  car: { icon: CarFront, label: "Mobil" },
  cart: { icon: ShoppingCart, label: "Keranjang belanja" },
  food: { icon: Utensils, label: "Makanan" },
  briefcase: { icon: BriefcaseBusiness, label: "Pekerjaan" },
  coins: { icon: Database, label: "Koin" },
  wallet: { icon: Wallet, label: "Dompet" },
  cash: { icon: Banknote, label: "Uang tunai" },
  bank: { icon: Building2, label: "Bank" },
  card: { icon: CreditCard, label: "Kartu" },
  savings: { icon: PiggyBank, label: "Tabungan" },
  tag: { icon: Tag, label: "Label" },
} satisfies Record<FinanceIcon, { icon: typeof House; label: string }>;

export const colorLabels: Record<FinanceColor, string> = {
  green: "Hijau",
  blue: "Biru",
  purple: "Ungu",
  pink: "Merah muda",
  orange: "Jingga",
  yellow: "Kuning",
  teal: "Hijau kebiruan",
  gray: "Abu-abu",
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
