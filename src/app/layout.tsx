import type { Metadata } from "next";
import { Providers } from "../components/providers";
import { Shell } from "../components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Dashboard · Finance for You",
    template: "%s · Finance for You",
  },
  description: "Aplikasi pencatatan kantong, transaksi, dan arus kas pribadi.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
