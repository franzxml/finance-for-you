"use client";

import { messages } from "../lib/i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Tags, Wallet, ArrowLeftRight } from "lucide-react";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/kantong", label: messages.wallets, icon: Wallet },
  { href: "/transaksi", label: messages.transactions, icon: ArrowLeftRight },
  { href: "/kategori", label: messages.categories, icon: Tags },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        {messages.skipNavigation}
      </a>
      <aside className="sidebar">
        <Link
          href="/"
          className="brand"
          aria-label="Finance for You, Dashboard"
        >
          <span>Finance for You</span>
        </Link>
        <nav aria-label={messages.mainNavigation}>
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="nav-item"
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <main id="main" className="main-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
