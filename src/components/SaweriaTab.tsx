"use client";

import { useState } from "react";
import {
  Plus,
  Copy,
  Check,
  Radio,
  Send,
  Trash2,
  Edit3,
  Power,
  Code2,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";
import type { PublicBridge } from "@/lib/storage";
import type { DeliveryMode, DonationEvent } from "@/lib/types";

interface SaweriaTabProps {
  bridges: PublicBridge[];
  donations: DonationEvent[];
  origin: string;
  onRefresh: () => Promise<void>;
  onSelectForScript: (bridgeId: string) => void;
}

const emptyBridgeForm = {
  name: "",
  deliveryMode: "both" as DeliveryMode,
  robloxUniverseId: "",
  robloxApiKey: "",
  messagingTopic: "SaweriaDonation",
  webhookSecret: "",
  requireSignature: false,
  minAmount: 1000,
};

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function SaweriaTab({
  bridges,
  donations,
  origin,
  onRefresh,
  onSelectForScript,
}: SaweriaTabProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyBridgeForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Test donation modal state
  const [testBridge, setTestBridge] = useState<PublicBridge | null>(null);
  const [testName, setTestName] = useState("Sultan Roblox");
  const [testAmount, setTestAmount] = useState(50000);
  const [testMessage, setTestMessage] = useState("Mantap map-nya! Gas terus!");
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  function openCreate() {
    setEditingId(null);
    setForm(emptyBridgeForm);
    setError("");
    setShowModal(true);
  }

  function openEdit(b: PublicBridge) {
    setEditingId(b.id);
    setForm({
      name: b.name,
      deliveryMode: b.deliveryMode,
      robloxUniverseId: b.robloxUniverseId,
      robloxApiKey: "",
      messagingTopic: b.messagingTopic,
      webhookSecret: "",
      requireSignature: b.requireSignature,
      minAmount: b.minAmount,
    });
    setError("");
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const endpoint = editingId
        ? `/api/admin/bridges/${editingId}`
        : "/api/admin/bridges";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan bridge.");
        setSaving(false);
        return;
      }
      setShowModal(false);
      await onRefresh();
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleEnabled(b: PublicBridge) {
    await fetch(`/api/admin/bridges/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !b.enabled }),
    });
    await onRefresh();
  }

  async function handleDelete(b: PublicBridge) {
    if (!confirm(`Hapus Saweria Bridge "${b.name}"?`)) return;
    await fetch(`/api/admin/bridges/${b.id}`, { method: "DELETE" });
    await onRefresh();
  }

  async function handleSendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testBridge) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch(`/api/admin/bridges/${testBridge.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donatorName: testName,
          amount: Number(testAmount),
          message: testMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResult(`Gagal: ${data.error || "Error"}`);
      } else {
        const oc = data.openCloud;
        const ocInfo =
          oc.status === "sent"
            ? "Open Cloud: TERKIRIM ke server Roblox!"
            : oc.status === "failed"
            ? `Open Cloud gagal (${oc.error}), tapi masuk antrean Polling!`
            : "Tersimpan di antrean Polling (akan muncul di Roblox dalam <= 5 detik).";
        setTestResult(`Berhasil! ${ocInfo}`);
        await onRefresh();
      }
    } catch {
      setTestResult("Gagal mengirim test donasi.");
    } finally {
      setSendingTest(false);
    }
  }

  function copyText(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  function modeBadge(mode: DeliveryMode) {
    if (mode === "both") {
      return (
        <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300 ring-1 ring-indigo-500/30">
          Open Cloud + Polling
        </span>
      );
    }
    if (mode === "open_cloud") {
      return (
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">
          Open Cloud Realtime
        </span>
      );
    }
    return (
      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/30">
        Polling HttpService
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">
            Penghubung Saweria → Roblox Map
          </h2>
          <p className="text-xs text-slate-400">
            Tempel URL Webhook di Saweria (Integration → Webhook), lalu pasang script
            Luau di map Roblox agar notifikasi donasi langsung muncul di layar player.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          Tambah Map Bridge
        </button>
      </div>

      {/* Bridges List */}
      {bridges.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <Radio className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Belum ada Saweria Bridge yang dibuat.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Buat 1 Bridge untuk setiap map Roblox agar kamu mendapatkan URL Webhook
            Saweria khusus.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {bridges.map((b) => {
            const webhookUrl = `${origin}/api/saweria/webhook/${b.id}`;
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white">{b.name}</h3>
                      {modeBadge(b.deliveryMode)}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          b.enabled
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {b.enabled ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>

                    {/* Webhook URL */}
                    <div>
                      <p className="mb-1 text-[11px] font-medium text-slate-400">
                        URL Webhook Saweria (tempel di Saweria → Integration → Webhook):
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="max-w-full overflow-x-auto rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 font-mono text-xs text-amber-200">
                          {webhookUrl}
                        </code>
                        <button
                          onClick={() => copyText(`wh_${b.id}`, webhookUrl)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                        >
                          {copiedKey === `wh_${b.id}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" /> Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Salin URL
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Config details */}
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                        Universe ID:{" "}
                        <strong className="font-mono text-white">
                          {b.robloxUniverseId || "Belum diisi"}
                        </strong>
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                        Open Cloud Key:{" "}
                        <strong className="font-mono text-white">
                          {b.hasRobloxApiKey ? b.robloxApiKeyPreview : "Belum diisi"}
                        </strong>
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                        Topic:{" "}
                        <strong className="font-mono text-indigo-300">
                          {b.messagingTopic}
                        </strong>
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                        Min Donasi:{" "}
                        <strong className="text-amber-300">
                          {formatRupiah(b.minAmount)}
                        </strong>
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                        Total Masuk:{" "}
                        <strong className="text-emerald-300">
                          {b.totalDonationsCount}x ({formatRupiah(b.totalDonationsAmount)})
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setTestBridge(b);
                        setTestResult(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Test Donasi
                    </button>
                    <button
                      onClick={() => onSelectForScript(b.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Script Luau
                    </button>
                    <button
                      onClick={() => openEdit(b)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={() => toggleEnabled(b)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                      title={b.enabled ? "Nonaktifkan" : "Aktifkan"}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(b)}
                      className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                      title="Hapus"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Donations Feed */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Riwayat Donasi Terbaru ({donations.length})
          </h3>
          <span className="text-[11px] text-slate-400">
            Menampilkan donasi Saweria & simulasi test
          </span>
        </div>

        {donations.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Belum ada donasi masuk. Klik tombol &ldquo;Test Donasi&rdquo; pada salah satu
            bridge untuk mencoba!
          </p>
        ) : (
          <div className="space-y-2.5">
            {donations.slice(0, 20).map((d) => (
              <div
                key={d.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {d.donatorName}
                    </span>
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">
                      {formatRupiah(d.amount)}
                    </span>
                    {d.isTest && (
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-400">
                        TEST
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500">
                      → {d.bridgeName}
                    </span>
                  </div>
                  {d.message && (
                    <p className="text-xs text-slate-300">&ldquo;{d.message}&rdquo;</p>
                  )}
                </div>

                <div className="flex flex-col items-start gap-1 text-[11px] sm:items-end">
                  <div className="flex items-center gap-1">
                    {d.openCloudStatus === "sent" && (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Open Cloud Terkirim
                      </span>
                    )}
                    {d.openCloudStatus === "failed" && (
                      <span
                        className="inline-flex items-center gap-1 text-rose-400"
                        title={d.openCloudError || ""}
                      >
                        <AlertCircle className="h-3.5 w-3.5" /> Open Cloud Gagal (Polling
                        OK)
                      </span>
                    )}
                    {d.openCloudStatus === "skipped" && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="h-3.5 w-3.5" /> Antrean Polling Siap
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500">
                    {new Date(d.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Bridge Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingId ? "Edit Saweria Bridge" : "Tambah Map Bridge Baru"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Nama Map / Project Roblox *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="cth: Map Nongkrong Nusantara"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Mode Pengiriman ke Roblox
                  </label>
                  <select
                    value={form.deliveryMode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deliveryMode: e.target.value as DeliveryMode,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                  >
                    <option value="both">Keduanya (Open Cloud + Polling)</option>
                    <option value="polling">Polling HttpService saja</option>
                    <option value="open_cloud">Open Cloud Realtime saja</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Minimal Donasi (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={form.minAmount}
                    onChange={(e) =>
                      setForm({ ...form, minAmount: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-amber-300">
                  Pengaturan Roblox Open Cloud (Opsional jika pakai mode Polling)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Universe ID (Experience ID)
                    </label>
                    <input
                      type="text"
                      value={form.robloxUniverseId}
                      onChange={(e) =>
                        setForm({ ...form, robloxUniverseId: e.target.value })
                      }
                      placeholder="cth: 5123456789"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      MessagingService Topic
                    </label>
                    <input
                      type="text"
                      value={form.messagingTopic}
                      onChange={(e) =>
                        setForm({ ...form, messagingTopic: e.target.value })
                      }
                      placeholder="SaweriaDonation"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Roblox Open Cloud API Key{" "}
                    {editingId && "(kosongkan jika tidak ingin mengganti)"}
                  </label>
                  <input
                    type="password"
                    value={form.robloxApiKey}
                    onChange={(e) =>
                      setForm({ ...form, robloxApiKey: e.target.value })
                    }
                    placeholder="Izin: universe-messaging-service:publish"
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-300">
                  Keamanan Webhook Saweria (Opsional)
                </p>
                <input
                  type="password"
                  value={form.webhookSecret}
                  onChange={(e) =>
                    setForm({ ...form, webhookSecret: e.target.value })
                  }
                  placeholder={
                    editingId
                      ? "Saweria Stream Key (kosongkan jika tidak diganti)"
                      : "Saweria Stream Key (dari menu Webhook Saweria)"
                  }
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-500"
                />
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.requireSignature}
                    onChange={(e) =>
                      setForm({ ...form, requireSignature: e.target.checked })
                    }
                    className="rounded border-slate-600 bg-slate-900"
                  />
                  Wajibkan verifikasi HMAC Signature (aktifkan setelah Stream Key diisi)
                </label>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  {saving
                    ? "Menyimpan..."
                    : editingId
                    ? "Simpan Perubahan"
                    : "Buat Bridge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Test Donation Modal */}
      {testBridge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Test Donasi → {testBridge.name}
              </h3>
              <button
                onClick={() => setTestBridge(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendTest} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Nama Donatur Simulasi
                </label>
                <input
                  type="text"
                  required
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={testAmount}
                  onChange={(e) => setTestAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Pesan</label>
                <textarea
                  rows={2}
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>

              {testResult && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  {testResult}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestBridge(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={sendingTest}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {sendingTest ? "Mengirim..." : "Kirim Test ke Roblox"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
