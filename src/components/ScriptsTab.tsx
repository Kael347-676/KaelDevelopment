"use client";

import { useState } from "react";
import { Copy, Check, FileCode2, Sparkles, BookOpen } from "lucide-react";
import {
  generateLicenseValidatorLuau,
  generateSaweriaClientUILuau,
  generateSaweriaServerLuau,
} from "@/lib/luau-templates";
import type { PublicBridge } from "@/lib/storage";
import type { AssetLicense } from "@/lib/types";

interface ScriptsTabProps {
  licenses: AssetLicense[];
  bridges: PublicBridge[];
  origin: string;
  selectedLicenseId: string;
  selectedBridgeId: string;
  onSelectLicense: (id: string) => void;
  onSelectBridge: (id: string) => void;
}

export function ScriptsTab({
  licenses,
  bridges,
  origin,
  selectedLicenseId,
  selectedBridgeId,
  onSelectLicense,
  onSelectBridge,
}: ScriptsTabProps) {
  const [customDomain, setCustomDomain] = useState(origin);
  const [activeScript, setActiveScript] = useState<
    "license" | "saweria_server" | "saweria_client"
  >("license");
  const [allowInStudio, setAllowInStudio] = useState(true);
  const [copied, setCopied] = useState(false);

  const selectedLicense =
    licenses.find((l) => l.id === selectedLicenseId) || licenses[0] || null;
  const selectedBridge =
    bridges.find((b) => b.id === selectedBridgeId) || bridges[0] || null;

  const effectiveUrl = (
    customDomain ||
    origin ||
    "https://kael-development.vercel.app"
  ).trim();

  const licenseCode = generateLicenseValidatorLuau({
    baseUrl: effectiveUrl,
    assetCode: selectedLicense?.assetCode || "saweria-system",
    assetName: selectedLicense?.assetName || "Asset Roblox Saya",
    allowInStudio,
  });

  const saweriaServerCode = generateSaweriaServerLuau({
    baseUrl: effectiveUrl,
    bridgeId: selectedBridge?.id || "brg_demo12345",
    pollToken: selectedBridge?.pollToken || "ptk_isi_setelah_buat_bridge",
    messagingTopic: selectedBridge?.messagingTopic || "SaweriaDonation",
    deliveryMode: selectedBridge?.deliveryMode || "both",
    pollIntervalSec: 5,
  });

  const saweriaClientCode = generateSaweriaClientUILuau();

  const currentCode =
    activeScript === "license"
      ? licenseCode
      : activeScript === "saweria_server"
      ? saweriaServerCode
      : saweriaClientCode;

  const currentMeta =
    activeScript === "license"
      ? {
          filename: "LicenseValidator.luau (UNIVERSAL — Tanpa Key!)",
          location: "ServerScriptService → ModuleScript bernama LicenseValidator",
        }
      : activeScript === "saweria_server"
      ? {
          filename: "SaweriaReceiver.server.luau",
          location: "ServerScriptService → Script bernama SaweriaReceiver",
        }
      : {
          filename: "SaweriaNotificationUI.client.luau",
          location:
            "StarterPlayer → StarterPlayerScripts → LocalScript bernama SaweriaNotificationUI",
        };

  function handleCopy() {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white">
          Generator Script Luau untuk Roblox Studio
        </h2>
        <p className="text-xs text-slate-400">
          Script Lisensi sekarang <strong>100% Universal tanpa License Key</strong> —
          cukup pasang sekali di asset kamu, semua pembeli cukup didaftarkan lewat{" "}
          <strong>ID Akun Roblox</strong> mereka di dashboard!
        </p>
      </div>

      {/* Config controls */}
      <div className="grid gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            URL Web Live
          </label>
          <input
            type="text"
            value={customDomain || origin}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="https://kael-development.vercel.app"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Pilih Produk / Kode Asset
          </label>
          <select
            value={selectedLicense?.id || ""}
            onChange={(e) => onSelectLicense(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
          >
            {licenses.length === 0 ? (
              <option value="">Default: saweria-system</option>
            ) : (
              licenses.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.assetName} (kode: {l.assetCode || "all"})
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Pilih Saweria Bridge
          </label>
          <select
            value={selectedBridge?.id || ""}
            onChange={(e) => onSelectBridge(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
          >
            {bridges.length === 0 ? (
              <option value="">Belum ada bridge (pakai contoh)</option>
            ) : (
              bridges.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.deliveryMode})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Script tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveScript("license")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeScript === "license"
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
              : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <FileCode2 className="h-4 w-4" />
          1. License Validator (Universal / Tanpa Key)
        </button>
        <button
          onClick={() => setActiveScript("saweria_server")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeScript === "saweria_server"
              ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20"
              : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <FileCode2 className="h-4 w-4" />
          2. Saweria Server Receiver
        </button>
        <button
          onClick={() => setActiveScript("saweria_client")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeScript === "saweria_client"
              ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20"
              : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          3. Saweria Notification UI (Client)
        </button>
      </div>

      {activeScript === "license" && (
        <label className="inline-flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={allowInStudio}
            onChange={(e) => setAllowInStudio(e.target.checked)}
            className="rounded border-slate-700 bg-slate-900"
          />
          Izinkan bypass saat testing di Roblox Studio (RunService:IsStudio)
        </label>
      )}

      {/* Code Viewer */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
          <div>
            <p className="font-mono text-xs font-bold text-white">
              {currentMeta.filename}
            </p>
            <p className="text-[11px] text-slate-400">
              Lokasi di Roblox Studio:{" "}
              <span className="text-indigo-300">{currentMeta.location}</span>
            </p>
          </div>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" /> Tersalin!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Salin Script
              </>
            )}
          </button>
        </div>

        <pre className="max-h-[480px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
          <code>{currentCode}</code>
        </pre>
      </div>

      {/* Quick setup guide */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          <BookOpen className="h-4 w-4 text-indigo-400" />
          Panduan Singkat Pemasangan
        </div>
        <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-300">
          <li>
            Di <strong>Roblox Studio</strong> → <strong>Game Settings → Security</strong>{" "}
            → aktifkan <strong className="text-emerald-300">Allow HTTP Requests</strong>.
          </li>
          <li>
            Untuk <strong>Lisensi Akun Roblox (Tanpa Key)</strong>: masukkan{" "}
            <code>LicenseValidator</code> sekali saja ke asset yang kamu jual. Setiap ada
            pembeli baru, kamu cukup tambahkan <strong>User ID / Username Roblox</strong>{" "}
            mereka di tab <em>Lisensi Asset</em> — semua map pribadi &amp; map Community
            milik pembeli itu langsung aktif otomatis!
          </li>
          <li>
            Untuk <strong>Notifikasi Saweria</strong>: pasang{" "}
            <code>SaweriaReceiver</code> di <code>ServerScriptService</code> dan{" "}
            <code>SaweriaNotificationUI</code> di{" "}
            <code>StarterPlayer → StarterPlayerScripts</code>, lalu tempel{" "}
            <strong>URL Webhook</strong> di dashboard Saweria pembeli.
          </li>
        </ol>
      </div>
    </div>
  );
}
