import { messages } from "../../../lib/i18n";
import { readFinanceExport } from "../../../features/finance/repository";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

function* exportJson({
  wallets,
  categories,
  transactions,
  ...metadata
}: Awaited<ReturnType<typeof readFinanceExport>>) {
  yield JSON.stringify(metadata).slice(0, -1);
  for (const [key, rows] of Object.entries({
    wallets,
    categories,
    transactions,
  })) {
    yield `,"${key}":[`;
    for (const [index, row] of rows.entries()) {
      yield `${index ? "," : ""}${JSON.stringify(row)}`;
    }
    yield "]";
  }
  yield "}";
}

export async function GET() {
  try {
    const data = await readFinanceExport();
    const date = data.exportedAt.slice(0, 10);
    const chunks = exportJson(data);
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const chunk = chunks.next();
        if (chunk.done) controller.close();
        else controller.enqueue(encoder.encode(chunk.value));
      },
    });
    return new Response(body, {
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="finance-for-you-${date}.json"`,
      },
    });
  } catch {
    return Response.json(
      {
        message: messages.dataExportIsTemporarilyUnavailable,
      },
      { status: 503, headers },
    );
  }
}
