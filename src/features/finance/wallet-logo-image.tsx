"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { WalletView } from "./types";

export function walletLogoUrl(wallet?: WalletView) {
  if (wallet?.hasLogo)
    return `/api/kantong/${wallet.id}/logo?v=${wallet.version}`;
}

export function WalletLogoImage({
  src,
  fallback,
  alt = "",
}: {
  src?: string;
  fallback: ReactNode;
  alt?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return src && src !== failedSrc ? (
    <Image
      className="wallet-logo-image"
      src={src}
      alt={alt}
      width={52}
      height={52}
      unoptimized
      onError={() => setFailedSrc(src)}
    />
  ) : (
    fallback
  );
}
