import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  generatePollToken,
  readStore,
  toPublicBridge,
  writeStore,
} from "@/lib/storage";
import type { DeliveryMode } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = await readStore();
  const idx = store.bridges.findIndex((b) => b.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Bridge tidak ditemukan." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = store.bridges[idx];

    if (typeof body.name === "string" && body.name.trim()) {
      current.name = body.name.trim();
    }
    if (
      body.deliveryMode === "both" ||
      body.deliveryMode === "open_cloud" ||
      body.deliveryMode === "polling"
    ) {
      current.deliveryMode = body.deliveryMode as DeliveryMode;
    }
    if (typeof body.robloxUniverseId === "string") {
      current.robloxUniverseId = body.robloxUniverseId.trim();
    }
    if (typeof body.robloxApiKey === "string" && body.robloxApiKey.trim()) {
      current.robloxApiKey = body.robloxApiKey.trim();
    }
    if (body.clearRobloxApiKey === true) {
      current.robloxApiKey = "";
    }
    if (typeof body.webhookSecret === "string" && body.webhookSecret.trim()) {
      current.webhookSecret = body.webhookSecret.trim();
    }
    if (body.clearWebhookSecret === true) {
      current.webhookSecret = "";
    }
    if (typeof body.requireSignature === "boolean") {
      current.requireSignature = body.requireSignature;
    }
    if (typeof body.messagingTopic === "string" && body.messagingTopic.trim()) {
      current.messagingTopic = body.messagingTopic.trim();
    }
    if (body.minAmount !== undefined) {
      current.minAmount = Math.max(0, Number(body.minAmount) || 0);
    }
    if (typeof body.enabled === "boolean") {
      current.enabled = body.enabled;
    }
    if (body.rotatePollToken === true) {
      current.pollToken = generatePollToken();
    }

    store.bridges[idx] = current;
    await writeStore(store);

    return NextResponse.json({ ok: true, bridge: toPublicBridge(current) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui bridge." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = await readStore();
  const before = store.bridges.length;
  store.bridges = store.bridges.filter((b) => b.id !== id);
  if (store.bridges.length === before) {
    return NextResponse.json({ error: "Bridge tidak ditemukan." }, { status: 404 });
  }

  await writeStore(store);
  return NextResponse.json({ ok: true });
}
