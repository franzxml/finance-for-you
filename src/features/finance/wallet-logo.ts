import { messages } from "../../lib/i18n";
export const walletLogoTypes = ["image/png", "image/jpeg", "image/webp"];
export const walletLogoUploadLimit = 2 * 1024 * 1024;
export const walletLogoOutputLimit = 64 * 1024;
export const walletLogoBase64Limit = 4 * Math.ceil(walletLogoOutputLimit / 3);
export const walletLogoFormatError = messages.chooseAValidPngJpeg;
export const walletLogoSizeError = messages.theLogoCannotExceed2;
