import { language, messages } from "../lib/i18n";
import type { Metadata } from "next";
import { Providers } from "../components/providers";
import { Shell } from "../components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Dashboard · Finance for You",
    template: "%s · Finance for You",
  },
  description: messages.trackYourWalletsTransactionsAnd,
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang={language}>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
