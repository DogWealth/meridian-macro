import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED_INSTS = new Set(["BTC-USDT-SWAP", "ETH-USDT-SWAP"]);

export async function GET(req: NextRequest) {
  const rawInst = req.nextUrl.searchParams.get("instId") || "BTC-USDT-SWAP";
  const instId = ALLOWED_INSTS.has(rawInst) ? rawInst : "BTC-USDT-SWAP";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const [booksRes, tradesRes] = await Promise.all([
      fetch(
        `https://www.okx.com/api/v5/market/books?instId=${encodeURIComponent(
          instId
        )}&sz=30`,
        { signal: controller.signal, headers: { "User-Agent": "Mozilla/5.0" } }
      ),
      fetch(
        `https://www.okx.com/api/v5/market/trades?instId=${encodeURIComponent(
          instId
        )}&limit=100`,
        { signal: controller.signal, headers: { "User-Agent": "Mozilla/5.0" } }
      ),
    ]);

    const booksJson = booksRes.ok ? await booksRes.json() : null;
    const tradesJson = tradesRes.ok ? await tradesRes.json() : null;

    const book = booksJson?.data?.[0] ?? null;
    const trades = Array.isArray(tradesJson?.data) ? tradesJson.data : [];

    return NextResponse.json(
      {
        instId,
        ok: Boolean(book || trades.length > 0),
        book: book
          ? {
              asks: (book.asks as string[][]).map((r) => [
                Number(r[0]),
                Number(r[1]),
              ]),
              bids: (book.bids as string[][]).map((r) => [
                Number(r[0]),
                Number(r[1]),
              ]),
              ts: Number(book.ts),
            }
          : null,
        trades: trades.map(
          (t: {
            tradeId: string;
            px: string;
            sz: string;
            side: "buy" | "sell";
            ts: string;
          }) => ({
            tradeId: t.tradeId,
            price: Number(t.px),
            size: Number(t.sz),
            side: t.side,
            ts: Number(t.ts),
          })
        ),
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        instId,
        ok: false,
        error: err instanceof Error ? err.message : "seed fetch failed",
        book: null,
        trades: [],
      },
      { status: 200 }
    );
  } finally {
    clearTimeout(timer);
  }
}
