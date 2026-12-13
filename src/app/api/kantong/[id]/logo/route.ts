import { readWalletLogo } from "../../../../../features/finance/repository";
import { versionInput } from "../../../../../lib/validation";

const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const identity = versionInput.safeParse({
    ...(await params),
    version: new URL(request.url).searchParams.get("v"),
  });
  if (!identity.success) return new Response(null, { status: 404, headers });

  try {
    const { id, version } = identity.data;
    const logo = await readWalletLogo(id, version);
    if (!logo) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(Buffer.from(logo, "base64")), {
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
