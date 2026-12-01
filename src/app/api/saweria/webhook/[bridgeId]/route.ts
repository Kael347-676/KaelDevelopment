import { NextResponse } from "next/server";
import {
  publishToRobloxOpenCloud,
  verifySaweriaSignature,
  type SaweriaPayload,
} from "@/lib/saweria";
import { generateId, readStore, writeStore } from "@/lib/storage";
import type { DonationEvent } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ bridgeId: string }> }
) {
  const { bridgeId } = await context.params;
  const store = await readStore();
  const idx = store.bridges.findIndex((b) => b.id === bridgeId);

  if (idx === -1) {
    return NextResponse.json(
      { ok: false, error: "Bridge tidak ditemukan." },
      { status: 404 }
    );
  }

  const bridge = store.bridges[idx];
  if (!bridge.enabled) {
    return NextResponse.json(
      { ok: false, error: "Bridge sedang dinonaktifkan." },
      { status: 403 }
    );
  }

  const rawBody = await request.text();
  let payload: SaweriaPayload;
  try {
    payload = JSON.parse(rawBody) as SaweriaPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body bukan JSON yang valid." },
      { status: 400 }
    );
  }

  // Verifikasi tanda tangan HMAC Saweria jika Stream Key diatur & strict mode aktif
  const signature =
    request.headers.get("saweria-callback-signature") ||
    request.headers.get("x-saweria-signature");
  if (bridge.requireSignature && bridge.webhookSecret) {
    const validSig = verifySaweriaSignature(
      bridge.webhookSecret,
      signature,
      payload,
      rawBody
    );
    if (!validSig) {
      return NextResponse.json(
        { ok: false, error: "Signature Saweria tidak valid." },
        { status: 401 }
      );
    }
  }

  const amount = Number(payload.amount_raw ?? payload.amount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { ok: false, error: "Nominal donasi tidak valid." },
      { status: 400 }
    );
  }

  if (bridge.minAmount > 0 && amount < bridge.minAmount) {
    return NextResponse.json({
      ok: true,
      ignored: true,
      reason: `Nominal di bawah batas minimum (Rp ${bridge.minAmount}).`,
    });
  }

  const saweriaId = String(payload.id ?? generateId("swr"));
  // Cegah duplikasi jika Saweria retry webhook yang sama
  if (store.donations.some((d) => d.bridgeId === bridge.id && d.saweriaId === saweriaId)) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const nowMs = Date.now();
  const donation: DonationEvent = {
    id: generateId("don"),
    bridgeId: bridge.id,
    bridgeName: bridge.name,
    saweriaId,
    donatorName: String(payload.donator_name || "Seseorang").trim().slice(0, 80),
    amount,
    message: String(payload.message || "").trim().slice(0, 300),
    isTest: false,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
    openCloudStatus: "skipped",
    openCloudError: null,
  };

  const ocResult = await publishToRobloxOpenCloud(bridge, donation);
  donation.openCloudStatus = ocResult.status;
  donation.openCloudError = ocResult.error;

  bridge.totalDonationsCount = (bridge.totalDonationsCount || 0) + 1;
  bridge.totalDonationsAmount = (bridge.totalDonationsAmount || 0) + amount;
  store.bridges[idx] = bridge;
  store.donations.unshift(donation);

  await writeStore(store);

  return NextResponse.json({
    ok: true,
    donationId: donation.id,
    openCloudStatus: ocResult.status,
  });
}

// Endpoint GET sederhana agar mudah mengecek apakah URL webhook aktif di browser
export async function GET(
  _request: Request,
  context: { params: Promise<{ bridgeId: string }> }
) {
  const { bridgeId } = await context.params;
  const store = await readStore();
  const bridge = store.bridges.find((b) => b.id === bridgeId);
  if (!bridge) {
    return NextResponse.json(
      { ok: false, error: "Bridge tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    ok: true,
    bridge: bridge.name,
    enabled: bridge.enabled,
    message: "Saweria Webhook endpoint aktif! Gunakan method POST dari Saweria.",
  });
}
