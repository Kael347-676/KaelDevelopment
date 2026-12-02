import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import postgres from "postgres";
import type {
  AssetLicense,
  DonationEvent,
  LicenseVerifyLog,
  SaweriaBridge,
  StorageInfo,
  StoreData,
} from "./types";

const REDIS_KEY = "bloxbridge:store:v1";
const PG_ROW_ID = "main";

// Global singleton for serverless warm reuse
declare global {
  // eslint-disable-next-line no-var
  var __bloxbridgePg: ReturnType<typeof postgres> | undefined;
  // eslint-disable-next-line no-var
  var __bloxbridgePgInit: Promise<void> | undefined;
}

function getPostgresUrl(): string {
  return (
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    ""
  ).trim();
}

function getSupabaseRestConfig(): { url: string; serviceKey: string } | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/$/, "");
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();

  if (url && serviceKey) {
    return { url, serviceKey };
  }
  return null;
}

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (url && token) {
    return { url: url.replace(/\/$/, ""), token };
  }
  return null;
}

export function getStorageInfo(): StorageInfo {
  if (getPostgresUrl()) {
    return {
      mode: "supabase-pg",
      persistent: true,
      label: "Supabase / PostgreSQL (Permanen)",
    };
  }
  if (getSupabaseRestConfig()) {
    return {
      mode: "supabase-rest",
      persistent: true,
      label: "Supabase REST (Permanen)",
    };
  }
  if (getRedisCredentials()) {
    return {
      mode: "upstash",
      persistent: true,
      label: "Upstash Redis (Permanen)",
    };
  }
  if (process.env.VERCEL) {
    return {
      mode: "vercel-tmp",
      persistent: false,
      label: "Vercel /tmp (Sementara — sambungkan Supabase gratis)",
    };
  }
  return {
    mode: "local-file",
    persistent: true,
    label: "JSON Lokal (data/store.json)",
  };
}

function getLocalFilePath(): string {
  if (process.env.VERCEL) {
    return path.join("/tmp", "bloxbridge-store.json");
  }
  return path.join(process.cwd(), "data", "store.json");
}

function emptyStore(): StoreData {
  return {
    licenses: [],
    bridges: [],
    donations: [],
    logs: [],
  };
}

function normalizeStore(parsed: Partial<StoreData> | null | undefined): StoreData {
  if (!parsed || typeof parsed !== "object") return emptyStore();
  return {
    licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
    bridges: Array.isArray(parsed.bridges) ? parsed.bridges : [],
    donations: Array.isArray(parsed.donations) ? parsed.donations : [],
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
  };
}

function getPgClient(connUrl: string) {
  if (!globalThis.__bloxbridgePg) {
    const needsSsl =
      !connUrl.includes("localhost") && !connUrl.includes("127.0.0.1");
    globalThis.__bloxbridgePg = postgres(connUrl, {
      ssl: needsSsl ? "require" : false,
      prepare: false, // Kompatibel dengan Supabase Transaction Pooler (PgBouncer)
      max: 1,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return globalThis.__bloxbridgePg;
}

async function ensurePgTable(sql: ReturnType<typeof postgres>): Promise<void> {
  if (!globalThis.__bloxbridgePgInit) {
    globalThis.__bloxbridgePgInit = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS bloxbridge_store (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      globalThis.__bloxbridgePgInit = undefined;
      throw err;
    });
  }
  await globalThis.__bloxbridgePgInit;
}

async function readFromPostgres(connUrl: string): Promise<StoreData> {
  const sql = getPgClient(connUrl);
  await ensurePgTable(sql);
  const rows = await sql<{ data: StoreData | string }[]>`
    SELECT data FROM bloxbridge_store WHERE id = ${PG_ROW_ID} LIMIT 1
  `;
  if (rows.length === 0) return emptyStore();
  const raw = rows[0].data;
  if (typeof raw === "string") {
    try {
      return normalizeStore(JSON.parse(raw) as Partial<StoreData>);
    } catch {
      return emptyStore();
    }
  }
  return normalizeStore(raw);
}

async function writeToPostgres(connUrl: string, data: StoreData): Promise<void> {
  const sql = getPgClient(connUrl);
  await ensurePgTable(sql);
  const jsonText = JSON.stringify(data);
  await sql`
    INSERT INTO bloxbridge_store (id, data, updated_at)
    VALUES (${PG_ROW_ID}, ${jsonText}::jsonb, NOW())
    ON CONFLICT (id) DO UPDATE
    SET data = EXCLUDED.data, updated_at = NOW()
  `;
}

async function readFromSupabaseRest(
  url: string,
  serviceKey: string
): Promise<StoreData> {
  const res = await fetch(
    `${url}/rest/v1/bloxbridge_store?id=eq.${PG_ROW_ID}&select=data`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`Supabase REST GET failed: ${res.status}`);
  }
  const rows = (await res.json()) as { data?: Partial<StoreData> }[];
  if (!Array.isArray(rows) || rows.length === 0) return emptyStore();
  return normalizeStore(rows[0].data);
}

async function writeToSupabaseRest(
  url: string,
  serviceKey: string,
  data: StoreData
): Promise<void> {
  const res = await fetch(`${url}/rest/v1/bloxbridge_store`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      id: PG_ROW_ID,
      data,
      updated_at: new Date().toISOString(),
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Supabase REST UPSERT failed: ${res.status}`);
  }
}

async function readFromRedis(url: string, token: string): Promise<StoreData> {
  const res = await fetch(`${url}/get/${encodeURIComponent(REDIS_KEY)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis GET failed: ${res.status}`);
  }
  const json = (await res.json()) as { result: string | null };
  if (!json.result) return emptyStore();
  try {
    return normalizeStore(JSON.parse(json.result) as Partial<StoreData>);
  } catch {
    return emptyStore();
  }
}

async function writeToRedis(
  url: string,
  token: string,
  data: StoreData
): Promise<void> {
  const res = await fetch(`${url}/set/${encodeURIComponent(REDIS_KEY)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis SET failed: ${res.status}`);
  }
}

async function readFromLocalFile(): Promise<StoreData> {
  const filePath = getLocalFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return normalizeStore(JSON.parse(raw) as Partial<StoreData>);
  } catch {
    return emptyStore();
  }
}

async function writeToLocalFile(data: StoreData): Promise<void> {
  const filePath = getLocalFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

export async function readStore(): Promise<StoreData> {
  const pgUrl = getPostgresUrl();
  if (pgUrl) {
    return readFromPostgres(pgUrl);
  }
  const sbRest = getSupabaseRestConfig();
  if (sbRest) {
    return readFromSupabaseRest(sbRest.url, sbRest.serviceKey);
  }
  const redis = getRedisCredentials();
  if (redis) {
    return readFromRedis(redis.url, redis.token);
  }
  return readFromLocalFile();
}

export async function writeStore(data: StoreData): Promise<void> {
  const trimmed: StoreData = {
    licenses: data.licenses,
    bridges: data.bridges,
    donations: data.donations.slice(0, 300),
    logs: data.logs.slice(0, 300),
  };

  const pgUrl = getPostgresUrl();
  if (pgUrl) {
    await writeToPostgres(pgUrl, trimmed);
    return;
  }
  const sbRest = getSupabaseRestConfig();
  if (sbRest) {
    await writeToSupabaseRest(sbRest.url, sbRest.serviceKey, trimmed);
    return;
  }
  const redis = getRedisCredentials();
  if (redis) {
    await writeToRedis(redis.url, redis.token, trimmed);
    return;
  }
  await writeToLocalFile(trimmed);
}

export function generateLicenseKey(): string {
  const part = () => crypto.randomBytes(2).toString("hex").toUpperCase();
  return `BLX-${part()}-${part()}-${part()}`;
}

export function generateBridgeId(): string {
  return `brg_${crypto.randomBytes(5).toString("hex")}`;
}

export function generatePollToken(): string {
  return `ptk_${crypto.randomBytes(16).toString("hex")}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function parseIdList(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input
      .map((x) => String(x).trim())
      .filter((x) => x.length > 0);
  }
  if (typeof input === "string") {
    return input
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter((x) => x.length > 0);
  }
  return [];
}

export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

export type PublicBridge = Omit<SaweriaBridge, "robloxApiKey" | "webhookSecret"> & {
  hasRobloxApiKey: boolean;
  robloxApiKeyPreview: string;
  hasWebhookSecret: boolean;
  webhookSecretPreview: string;
};

export function toPublicBridge(b: SaweriaBridge): PublicBridge {
  const { robloxApiKey, webhookSecret, ...rest } = b;
  return {
    ...rest,
    hasRobloxApiKey: Boolean(robloxApiKey),
    robloxApiKeyPreview: maskSecret(robloxApiKey),
    hasWebhookSecret: Boolean(webhookSecret),
    webhookSecretPreview: maskSecret(webhookSecret),
  };
}

export type { AssetLicense, DonationEvent, LicenseVerifyLog, SaweriaBridge };
