"use client";

import { useState } from "react";
import {
  Plus,
  Copy,
  Check,
  Search,
  KeyRound,
  Trash2,
  Ban,
  PlayCircle,
  PauseCircle,
  Code2,
  Edit3,
  X,
} from "lucide-react";
import type { AssetLicense, LicenseStatus } from "@/lib/types";

interface LicensesTabProps {
  licenses: AssetLicense[];
  onRefresh: () => Promise<void>;
  onSelectForScript: (licenseId: string) => void;
}

const emptyForm = {
  assetName: "",
  buyerName: "",
  buyerContact: "",
  allowedUniverseIds: "",
  allowedPlaceIds: "",
  allowedCreatorIds: "",
  expiresAt: "",
  notes: "",
};

export function LicensesTab({
  licenses,
  onRefresh,
  onSelectForScript,
}: LicensesTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LicenseStatus>("all");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = licenses.filter((l) => {
    const q = search.toLowerCase();
    const matchText =
      !q ||
      l.assetName.toLowerCase().includes(q) ||
      l.buyerName.toLowerCase().includes(q) ||
      l.licenseKey.toLowerCase().includes(q) ||
      l.allowedPlaceIds.join(",").includes(q) ||
      l.allowedUniverseIds.join(",").includes(q);
    const matchStatus = statusFilter === "all" || l.status === statusFilter;
    return matchText && matchStatus;
  });

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowModal(true);
  }

  function openEdit(lic: AssetLicense) {
    setEditingId(lic.id);
    setForm({
      assetName: lic.assetName,
      buyerName: lic.buyerName,
      buyerContact: lic.buyerContact || "",
      allowedUniverseIds: lic.allowedUniverseIds.join(", "),
      allowedPlaceIds: lic.allowedPlaceIds.join(", "),
      allowedCreatorIds: lic.allowedCreatorIds.join(", "),
      expiresAt: lic.expiresAt ? lic.expiresAt.slice(0, 10) : "",
      notes: lic.notes || "",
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
        ? `/api/admin/licenses/${editingId}`
        : "/api/admin/licenses";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan lisensi.");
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

  async function updateStatus(id: string, status: LicenseStatus) {
    await fetch(`/api/admin/licenses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  }

  async function handleDelete(id: string, key: string) {
    if (!confirm(`Hapus lisensi ${key} secara permanen?`)) return;
    await fetch(`/api/admin/licenses/${id}`, { method: "DELETE" });
    await onRefresh();
  }

  function copyKey(id: string, key: string) {
    navigator.clipboard.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function statusBadge(status: LicenseStatus, expiresAt: string | null) {
    const isExpired = expiresAt && new Date(expiresAt).getTime() < Date.now();
    if (status === "active" && isExpired) {
      return (
        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
          Expired
        </span>
      );
    }
    if (status === "active") {
      return (
        <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
          Aktif
        </span>
      );
    }
    if (status === "suspended") {
      return (
        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
          Ditangguhkan
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30">
        Dicabut
      </span>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Lisensi Asset Roblox</h2>
          <p className="text-xs text-slate-400">
            Kelola license key pembeli, kunci ke Place ID / Universe ID / Creator ID,
            dan pantau pengecekan script.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Buat Lisensi Baru
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama asset, pembeli, license key, atau Place/Universe ID..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | LicenseStatus)}
          className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
        >
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="suspended">Ditangguhkan</option>
          <option value="revoked">Dicabut</option>
        </select>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <KeyRound className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Belum ada lisensi yang cocok.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Klik &ldquo;Buat Lisensi Baru&rdquo; untuk membuat license key pertama untuk asset
            Roblox kamu.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((lic) => (
            <div
              key={lic.id}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 transition hover:border-slate-700"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-white">{lic.assetName}</h3>
                    {statusBadge(lic.status, lic.expiresAt)}
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {lic.expiresAt
                        ? `Exp: ${new Date(lic.expiresAt).toLocaleDateString("id-ID")}`
                        : "Lifetime"}
                    </span>
                  </div>

                  {/* License Key box */}
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 font-mono text-xs font-semibold tracking-wider text-indigo-200">
                      {lic.licenseKey}
                    </code>
                    <button
                      onClick={() => copyKey(lic.id, lic.licenseKey)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-slate-700 hover:text-white"
                    >
                      {copiedId === lic.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Salin Key
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                    <span>
                      Pembeli:{" "}
                      <strong className="text-slate-200">{lic.buyerName}</strong>
                      {lic.buyerContact ? ` (${lic.buyerContact})` : ""}
                    </span>
                    <span>
                      Verifikasi:{" "}
                      <strong className="text-slate-200">{lic.verifyCount}x</strong>
                    </span>
                    {lic.lastVerifiedAt && (
                      <span>
                        Terakhir dicek:{" "}
                        <strong className="text-slate-200">
                          {new Date(lic.lastVerifiedAt).toLocaleString("id-ID")}
                        </strong>
                      </span>
                    )}
                  </div>

                  {/* Whitelist IDs */}
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                    <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                      Universe ID:{" "}
                      <span className="font-mono text-indigo-300">
                        {lic.allowedUniverseIds.length > 0
                          ? lic.allowedUniverseIds.join(", ")
                          : "Bebas"}
                      </span>
                    </span>
                    <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                      Place ID:{" "}
                      <span className="font-mono text-indigo-300">
                        {lic.allowedPlaceIds.length > 0
                          ? lic.allowedPlaceIds.join(", ")
                          : "Bebas"}
                      </span>
                    </span>
                    <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                      Creator ID:{" "}
                      <span className="font-mono text-indigo-300">
                        {lic.allowedCreatorIds.length > 0
                          ? lic.allowedCreatorIds.join(", ")
                          : "Bebas"}
                      </span>
                    </span>
                  </div>

                  {lic.notes && (
                    <p className="text-xs italic text-slate-500">
                      Catatan: {lic.notes}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onSelectForScript(lic.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Script Luau
                  </button>
                  <button
                    onClick={() => openEdit(lic)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
                    title="Edit Lisensi"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {lic.status !== "active" ? (
                    <button
                      onClick={() => updateStatus(lic.id, "active")}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Aktifkan
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => updateStatus(lic.id, "suspended")}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300 transition hover:bg-amber-500/20"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Suspend
                      </button>
                      <button
                        onClick={() => updateStatus(lic.id, "revoked")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 transition hover:bg-rose-500/20"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Cabut
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(lic.id, lic.licenseKey)}
                    className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                    title="Hapus Permanen"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingId ? "Edit Lisensi Asset" : "Buat Lisensi Asset Baru"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Nama Asset / Produk *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.assetName}
                    onChange={(e) => setForm({ ...form, assetName: e.target.value })}
                    placeholder="cth: Saweria Board Pro v2"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Nama Pembeli *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.buyerName}
                    onChange={(e) => setForm({ ...form, buyerName: e.target.value })}
                    placeholder="cth: RakaDev / @rakadev"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Kontak Pembeli (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.buyerContact}
                    onChange={(e) =>
                      setForm({ ...form, buyerContact: e.target.value })
                    }
                    placeholder="Discord / WhatsApp"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Tanggal Kadaluarsa (Kosong = Lifetime)
                  </label>
                  <input
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-indigo-300">
                  Penguncian Map Roblox (Kosongkan jika bebas di map mana saja)
                </p>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Allowed Universe IDs (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={form.allowedUniverseIds}
                    onChange={(e) =>
                      setForm({ ...form, allowedUniverseIds: e.target.value })
                    }
                    placeholder="cth: 5123456789, 5987654321"
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Allowed Place IDs (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={form.allowedPlaceIds}
                    onChange={(e) =>
                      setForm({ ...form, allowedPlaceIds: e.target.value })
                    }
                    placeholder="cth: 12345678901"
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Allowed Creator / Group IDs (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={form.allowedCreatorIds}
                    onChange={(e) =>
                      setForm({ ...form, allowedCreatorIds: e.target.value })
                    }
                    placeholder="cth: 34567890"
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Catatan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Catatan tambahan..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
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
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {saving
                    ? "Menyimpan..."
                    : editingId
                    ? "Simpan Perubahan"
                    : "Generate Lisensi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
