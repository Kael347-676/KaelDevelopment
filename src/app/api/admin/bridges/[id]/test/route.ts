import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { publishToRobloxOpenCloud } from "@/lib/saweria";
import { generateId, readStore, writeStore } from "@/lib/storage";
import type { DonationEvent } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = await readStore();
  const bridge = store.bridges.find((b) => b.id === id);
  if (!bridge) {
    return NextResponse.json({ error: "Bridge tidak ditemukan." }, { status: 404 });
  }

  let donatorName = "Tester BloxBridge";
  let amount = 25000;
  let message = "Tes notifikasi Saweria ke map Roblox!";

  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (typeof body.donatorName === "string" && body.donatorName.trim()) {
      donatorName = body.donatorName.trim();
    }
    if (body.amount !== undefined && Number(body.amount) > 0) {
      amount = Number(body.amount);
    }
    if (typeof body.message === "string") {
      message = body.message.trim();
    }
  } catch {
    // Gunakan default test payload jika body kosong
  }

  const nowMs = Date.now();
  const donation: DonationEvent = {
    id: generateId("don"),
    bridgeId: bridge.id,
    bridgeName: bridge.name,
    saweriaId: `test_${nowMs}`,
    donatorName,
    amount,
    message,
    isTest: true,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
    openCloudStatus: "skipped",
    openCloudError: null,
  };

  const ocResult = await publishToRobloxOpenCloud(bridge, donation);
  donation.openCloudStatus = ocResult.status;
  donation.openCloudError = ocResult.error;

  store.donations.unshift(donation);
  await writeStore(store);

  return NextResponse.json({
    ok: true,
    donation,
    openCloud: ocResult,
  });
}
