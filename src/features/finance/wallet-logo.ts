export const walletLogoTypes = ["image/png", "image/jpeg", "image/webp"];
export const walletLogoUploadLimit = 2 * 1024 * 1024;
export const walletLogoOutputLimit = 64 * 1024;
export const walletLogoBase64Limit = 4 * Math.ceil(walletLogoOutputLimit / 3);
export const walletLogoFormatError =
  "Pilih gambar PNG, JPEG, atau WebP yang valid.";
export const walletLogoSizeError = "Ukuran logo maksimal 2 MiB.";
