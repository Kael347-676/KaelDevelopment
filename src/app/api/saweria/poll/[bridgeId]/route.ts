import crypto from "crypto";
import { NextResponse } from "next/server";
import { readStore } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ bridgeId: string }> }
) {
  const { bridgeId } = await context.params;
  const { searchParams } = new URL(request.url);
  const token =
    searchParams.get("token") ||
    request.headers.get("x-bridge-token") ||
    "";
  const sinceRaw = searchParams.get("since");
  const sinceMs = sinceRaw ? Number(sinceRaw) : Date.now() - 30_000;

  const store = await readStore();
  const bridge = store.bridges.find((b) => b.id === bridgeId);

  if (!bridge) {
    return NextResponse.json(
      { ok: false, error: "Bridge tidak ditemukan." },
      { status: 404 }
    );
  }

  const a = Buffer.from(token);
  const b = Buffer.from(bridge.pollToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { ok: false, error: "Poll token tidak valid." },
      { status: 401 }
    );
  }

  if (!bridge.enabled) {
    return NextResponse.json({
      ok: true,
      enabled: false,
      serverTimeMs: Date.now(),
      donations: [],
    });
  }

  const safeSince = Number.isFinite(sinceMs) ? sinceMs : Date.now() - 30_000;

  // Kembalikan donasi baru untuk bridge ini secara urut dari yang paling lama ke terbaru
  const matching = store.donations
    .filter((d) => d.bridgeId === bridge.id && d.createdAtMs > safeSince)
    .reverse()
    .map((d) => ({
      id: d.id,
      donator_name: d.donatorName,
      amount: d.amount,
      message: d.message,
      is_test: d.isTest,
      created_at: d.createdAt,
      created_at_ms: d.createdAtMs,
    }));

  const latestMs =
    matching.length > 0
      ? matching[matching.length - 1].created_at_ms
      : Date.now();

  return NextResponse.json({
    ok: true,
    enabled: true,
    serverTimeMs: latestMs,
    donations: matching,
  });
}
