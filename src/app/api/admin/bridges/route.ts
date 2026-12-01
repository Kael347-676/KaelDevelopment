import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  generateBridgeId,
  generatePollToken,
  readStore,
  toPublicBridge,
  writeStore,
} from "@/lib/storage";
import type { DeliveryMode, SaweriaBridge } from "@/lib/types";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = await readStore();
  return NextResponse.json({ bridges: store.bridges.map(toPublicBridge) });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Nama map / project wajib diisi." },
        { status: 400 }
      );
    }

    const modeRaw = String(body.deliveryMode ?? "both");
    const deliveryMode: DeliveryMode =
      modeRaw === "open_cloud" || modeRaw === "polling" ? modeRaw : "both";

    const bridge: SaweriaBridge = {
      id: generateBridgeId(),
      name,
      webhookSecret: String(body.webhookSecret ?? "").trim(),
      requireSignature: Boolean(body.requireSignature),
      pollToken: generatePollToken(),
      deliveryMode,
      robloxUniverseId: String(body.robloxUniverseId ?? "").trim(),
      robloxApiKey: String(body.robloxApiKey ?? "").trim(),
      messagingTopic:
        String(body.messagingTopic ?? "SaweriaDonation").trim() ||
        "SaweriaDonation",
      minAmount: Math.max(0, Number(body.minAmount) || 0),
      enabled: body.enabled !== false,
      linkedLicenseId:
        typeof body.linkedLicenseId === "string" && body.linkedLicenseId.trim()
          ? body.linkedLicenseId.trim()
          : null,
      createdAt: new Date().toISOString(),
      totalDonationsCount: 0,
      totalDonationsAmount: 0,
    };

    const store = await readStore();
    store.bridges.unshift(bridge);
    await writeStore(store);

    return NextResponse.json(
      { ok: true, bridge: toPublicBridge(bridge) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat Saweria bridge." },
      { status: 400 }
    );
  }
}
