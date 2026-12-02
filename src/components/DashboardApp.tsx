"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Shield,
  LayoutDashboard,
  KeyRound,
  Radio,
  Code2,
  ScrollText,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Database,
  CheckCircle2,
  XCircle,
  Wallet,
  Activity,
} from "lucide-react";
import type { PublicBridge } from "@/lib/storage";
import type {
  AssetLicense,
  DonationEvent,
  LicenseVerifyLog,
  StorageInfo,
} from "@/lib/types";
import { LicensesTab } from "./LicensesTab";
import { SaweriaTab } from "./SaweriaTab";
import { ScriptsTab } from "./ScriptsTab";

type TabId = "overview" | "licenses" | "saweria" | "scripts" | "logs";

interface OverviewData {
  storage: StorageInfo;
  usingDefaultPassword: boolean;
  stats: {
    totalLicenses: number;
    activeLicenses: number;
    totalVerifications: number;
    totalBridges: number;
    activeBridges: number;
    totalDonationsCount: number;
    totalDonationsAmount: number;
    allEventsCount: number;
  };
  licenses: AssetLicense[];
  bridges: PublicBridge[];
  donations: DonationEvent[];
  logs: LicenseVerifyLog[];
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DashboardApp() {
  const [tab, setTab] = useState<TabId>("overview");
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [origin, setOrigin] = useState("");
  const [selectedLicenseId, setSelectedLicenseId] = useState("");
  const [selectedBridgeId, setSelectedBridgeId] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const fetchOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as OverviewData;
        setData(json);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.reload();
  }

  const navItems: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "licenses", label: "Lisensi Asset", icon: KeyRound },
    { id: "saweria", label: "Saweria Bridge", icon: Radio },
    { id: "scripts", label: "Script Luau", icon: Code2 },
    { id: "logs", label: "Log Verifikasi", icon: ScrollText },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                BloxBridge Studio
              </h1>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Roblox Asset Licensing & Saweria-to-Roblox Bridge
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data?.storage && (
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium md:inline-flex ${
                  data.storage.persistent
                    ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/25"
                    : "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/25"
                }`}
              >
                <Database className="h-3 w-3" />
                {data.storage.label}
              </span>
            )}

            <button
              onClick={fetchOverview}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl overflow-x-auto px-4 sm:px-6">
          <nav className="flex gap-1 pb-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/40"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Warnings */}
        {data && (!data.storage.persistent || data.usingDefaultPassword) && (
          <div className="mb-6 space-y-2">
            {!data.storage.persistent && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <strong>Mode Penyimpanan Sementara (Vercel /tmp):</strong> Agar data
                  lisensi & bridge tersimpan permanen secara gratis, sambungkan{" "}
                  <strong>Supabase</strong> lewat{" "}
                  <strong>Vercel Dashboard → Storage → Supabase</strong> (atau isi
                  Environment Variable <code className="font-mono">DATABASE_URL</code>{" "}
                  dari proyek Supabase kamu). Tabel database akan dibuat otomatis!
                </div>
              </div>
            )}
            {data.usingDefaultPassword && (
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <div>
                  Kamu masih menggunakan password default (<code className="font-mono">admin123</code>).
                  Tambahkan Environment Variable <code className="font-mono">ADMIN_PASSWORD</code>{" "}
                  dan <code className="font-mono">SESSION_SECRET</code> di Vercel agar dashboard aman.
                </div>
              </div>
            )}
          </div>
        )}

        {loading || !data ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Memuat data dashboard...
          </div>
        ) : (
          <>
            {tab === "overview" && (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Lisensi Aktif</span>
                      <KeyRound className="h-4 w-4 text-indigo-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {data.stats.activeLicenses}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        / {data.stats.totalLicenses} total
                      </span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Total Verifikasi Script</span>
                      <Activity className="h-4 w-4 text-emerald-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {data.stats.totalVerifications}x
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Saweria Bridge Aktif</span>
                      <Radio className="h-4 w-4 text-amber-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {data.stats.activeBridges}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        / {data.stats.totalBridges} map
                      </span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Total Donasi Real</span>
                      <Wallet className="h-4 w-4 text-amber-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-amber-300">
                      {formatRupiah(data.stats.totalDonationsAmount)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {data.stats.totalDonationsCount} donasi masuk
                    </p>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">
                        Donasi Saweria Terbaru
                      </h3>
                      <button
                        onClick={() => setTab("saweria")}
                        className="text-xs font-medium text-amber-400 hover:text-amber-300"
                      >
                        Kelola Bridge →
                      </button>
                    </div>
                    {data.donations.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        Belum ada donasi masuk. Buat Map Bridge lalu coba kirim Test Donasi!
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.donations.slice(0, 5).map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                          >
                            <div className="min-w-0 pr-3">
                              <p className="truncate text-xs font-semibold text-white">
                                {d.donatorName}{" "}
                                {d.isTest && (
                                  <span className="ml-1 rounded bg-slate-800 px-1 py-0.5 text-[10px] text-slate-400">
                                    TEST
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-[11px] text-slate-400">
                                {d.message || d.bridgeName}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-bold text-amber-300">
                              {formatRupiah(d.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">
                        Log Cek Lisensi Terbaru
                      </h3>
                      <button
                        onClick={() => setTab("logs")}
                        className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                      >
                        Lihat Semua →
                      </button>
                    </div>
                    {data.logs.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        Belum ada aktivitas pengecekan lisensi dari Roblox.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.logs.slice(0, 5).map((log) => (
                          <div
                            key={log.id}
                            className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {log.valid ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-mono text-xs text-white">
                                  {log.licenseKey}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">
                                  {log.reason} {log.placeId ? `• Place ${log.placeId}` : ""}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-[10px] text-slate-500">
                              {new Date(log.timestamp).toLocaleTimeString("id-ID")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "licenses" && (
              <LicensesTab
                licenses={data.licenses}
                onRefresh={fetchOverview}
                onSelectForScript={(id) => {
                  setSelectedLicenseId(id);
                  setTab("scripts");
                }}
              />
            )}

            {tab === "saweria" && (
              <SaweriaTab
                bridges={data.bridges}
                donations={data.donations}
                origin={origin}
                onRefresh={fetchOverview}
                onSelectForScript={(id) => {
                  setSelectedBridgeId(id);
                  setTab("scripts");
                }}
              />
            )}

            {tab === "scripts" && (
              <ScriptsTab
                licenses={data.licenses}
                bridges={data.bridges}
                origin={origin}
                selectedLicenseId={selectedLicenseId}
                selectedBridgeId={selectedBridgeId}
                onSelectLicense={setSelectedLicenseId}
                onSelectBridge={setSelectedBridgeId}
              />
            )}

            {tab === "logs" && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Log Verifikasi Lisensi Asset
                  </h2>
                  <p className="text-xs text-slate-400">
                    Memantau setiap server Roblox yang memverifikasi License Key — berguna
                    untuk mendeteksi penyalahgunaan atau asset bocor (leak).
                  </p>
                </div>

                {data.logs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-xs text-slate-500">
                    Belum ada log verifikasi masuk.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase text-slate-400">
                        <tr>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Akun / Community</th>
                          <th className="px-4 py-3">Asset</th>
                          <th className="px-4 py-3">Place / Universe / Creator</th>
                          <th className="px-4 py-3">Keterangan</th>
                          <th className="px-4 py-3">Waktu</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {data.logs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-800/30">
                            <td className="px-4 py-3">
                              {log.valid ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" /> Valid
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                                  <XCircle className="h-3 w-3" /> Ditolak
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-indigo-200">
                              {log.licenseKey}
                            </td>
                            <td className="px-4 py-3 text-slate-200">
                              {log.assetName}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                              P:{log.placeId || "-"} / U:{log.universeId || "-"} / C:
                              {log.creatorId || "-"}
                            </td>
                            <td className="px-4 py-3 text-slate-300">{log.reason}</td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                              {new Date(log.timestamp).toLocaleString("id-ID")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
