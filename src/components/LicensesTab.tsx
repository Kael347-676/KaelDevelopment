"use client";

import { useState } from "react";
import {
  Plus,
  Search,
  UserCheck,
  Users,
  Trash2,
  Ban,
  PlayCircle,
  PauseCircle,
  Code2,
  Edit3,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import type { AssetLicense, LicenseStatus } from "@/lib/types";

interface LicensesTabProps {
  licenses: AssetLicense[];
  onRefresh: () => Promise<void>;
  onSelectForScript: (licenseId: string) => void;
}

const emptyForm = {
  robloxUserId: "",
  robloxUsername: "",
  buyerName: "",
  buyerContact: "",
  assetName: "",
  assetCode: "saweria-system",
  allowOwnedCommunities: true,
  allowedUniverseIds: "",
  allowedPlaceIds: "",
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
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupInfo, setLookupInfo] = useState<string | null>(null);

  const filtered = licenses.filter((l) => {
    const q = search.toLowerCase();
    const matchText =
      !q ||
      l.assetName.toLowerCase().includes(q) ||
      (l.assetCode || "").toLowerCase().includes(q) ||
      l.buyerName.toLowerCase().includes(q) ||
      (l.robloxUserId || "").includes(q) ||
      (l.robloxUsername || "").toLowerCase().includes(q) ||
      l.allowedUniverseIds.join(",").includes(q) ||
      l.allowedPlaceIds.join(",").includes(q);
    const matchStatus = statusFilter === "all" || l.status === statusFilter;
    return matchText && matchStatus;
  });

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setLookupInfo(null);
    setShowModal(true);
  }

  function openEdit(lic: AssetLicense) {
    setEditingId(lic.id);
    setForm({
      robloxUserId: lic.robloxUserId || "",
      robloxUsername: lic.robloxUsername || "",
      buyerName: lic.buyerName,
      buyerContact: lic.buyerContact || "",
      assetName: lic.assetName,
      assetCode: lic.assetCode || "all",
      allowOwnedCommunities: lic.allowOwnedCommunities !== false,
      allowedUniverseIds: lic.allowedUniverseIds.join(", "),
      allowedPlaceIds: lic.allowedPlaceIds.join(", "),
      expiresAt: lic.expiresAt ? lic.expiresAt.slice(0, 10) : "",
      notes: lic.notes || "",
    });
    setError("");
    setLookupInfo(
      lic.robloxUsername
        ? `Terverifikasi: @${lic.robloxUsername} (ID: ${lic.robloxUserId})`
        : null
    );
    setShowModal(true);
  }

  async function handleLookupRoblox() {
    const q = form.robloxUserId.trim();
    if (!q) return;
    setLookingUp(true);
    setLookupInfo(null);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/roblox-user?q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Akun Roblox tidak ditemukan.");
      } else {
        setForm((prev) => ({
          ...prev,
          robloxUserId: data.user.userId,
          robloxUsername: data.user.username,
          buyerName: prev.buyerName || data.user.displayName || data.user.username,
        }));
        setLookupInfo(
          `Ditemukan: ${data.user.displayName} (@${data.user.username}) • ID ${data.user.userId}`
        );
      }
    } catch {
      setError("Gagal mengecek akun Roblox.");
    } finally {
      setLookingUp(false);
    }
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
          expiresAt: form.expiresAt
            ? new Date(`${form.expiresAt}T23:59:59`).toISOString()
            : "",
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

  async function handleDelete(id: string, label: string) {
    if (!confirm(`Hapus lisensi milik ${label} secara permanen?`)) return;
    await fetch(`/api/admin/licenses/${id}`, { method: "DELETE" });
    await onRefresh();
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
          <h2 className="text-lg font-bold text-white">
            Lisensi Asset Roblox (Berbasis Akun Roblox — Tanpa Key!)
          </h2>
          <p className="text-xs text-slate-400">
            Cukup masukkan <strong>Roblox User ID / Username</strong> pembeli — otomatis
            berlaku di semua map pribadi &amp; Community/Group miliknya sendiri!
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Tambah Akun Berlisensi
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
            placeholder="Cari username / Roblox User ID, nama asset, kode produk, atau Universe ID..."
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
          <UserCheck className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Belum ada akun berlisensi.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Klik &ldquo;Tambah Akun Berlisensi&rdquo; lalu masukkan ID Roblox atau
            Username pembeli — tanpa perlu membuat License Key!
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
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-white">{lic.assetName}</h3>
                    {statusBadge(lic.status, lic.expiresAt)}
                    <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] text-indigo-300">
                      kode: {lic.assetCode || "all"}
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {lic.expiresAt
                        ? `Exp: ${new Date(lic.expiresAt).toLocaleDateString("id-ID")}`
                        : "Lifetime"}
                    </span>
                  </div>

                  {/* Roblox Account Pill */}
                  <div className="flex flex-wrap items-center gap-2">
                    {lic.robloxUserId ? (
                      <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="font-semibold">
                          {lic.robloxUsername ? `@${lic.robloxUsername}` : lic.buyerName}
                        </span>
                        <span className="font-mono text-emerald-300/90">
                          (ID: {lic.robloxUserId})
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-300">
                        Mode Khusus Universe/Place ID
                      </div>
                    )}

                    {lic.robloxUserId && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium ${
                          lic.allowOwnedCommunities !== false
                            ? "border border-indigo-500/25 bg-indigo-500/10 text-indigo-200"
                            : "border border-slate-800 bg-slate-950 text-slate-400"
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        {lic.allowOwnedCommunities !== false
                          ? "Semua Map + Community Sendiri"
                          : "Hanya Map Pribadi"}
                      </span>
                    )}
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
                        Terakhir aktif:{" "}
                        <strong className="text-slate-200">
                          {new Date(lic.lastVerifiedAt).toLocaleString("id-ID")}
                        </strong>
                        {lic.lastGameInfo?.groupName
                          ? ` • Community "${lic.lastGameInfo.groupName}"`
                          : ""}
                      </span>
                    )}
                  </div>

                  {/* Optional Universe/Place constraints */}
                  {(lic.allowedUniverseIds.length > 0 ||
                    lic.allowedPlaceIds.length > 0) && (
                    <div className="flex flex-wrap gap-2 pt-0.5 text-[11px]">
                      {lic.allowedUniverseIds.length > 0 && (
                        <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                          Khusus Universe ID:{" "}
                          <span className="font-mono text-indigo-300">
                            {lic.allowedUniverseIds.join(", ")}
                          </span>
                        </span>
                      )}
                      {lic.allowedPlaceIds.length > 0 && (
                        <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-slate-300">
                          Khusus Place ID:{" "}
                          <span className="font-mono text-indigo-300">
                            {lic.allowedPlaceIds.join(", ")}
                          </span>
                        </span>
                      )}
                    </div>
                  )}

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
                    Script Universal
                  </button>
                  <button
                    onClick={() => openEdit(lic)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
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
                    onClick={() =>
                      handleDelete(
                        lic.id,
                        lic.robloxUsername
                          ? `@${lic.robloxUsername}`
                          : lic.buyerName
                      )
                    }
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
                {editingId
                  ? "Edit Lisensi Akun Roblox"
                  : "Tambah Akun Roblox Berlisensi"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Primary: Roblox User ID / Username */}
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-emerald-300">
                    Roblox User ID atau Username Pembeli *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.robloxUserId}
                      onChange={(e) =>
                        setForm({ ...form, robloxUserId: e.target.value })
                      }
                      placeholder="cth: 123456789 atau UsernameRoblox"
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={handleLookupRoblox}
                      disabled={lookingUp || !form.robloxUserId.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {lookingUp ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                      Cek Akun
                    </button>
                  </div>
                  {lookupInfo && (
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      {lookupInfo}
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowOwnedCommunities}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        allowOwnedCommunities: e.target.checked,
                      })
                    }
                    className="mt-0.5 rounded border-slate-600 bg-slate-900"
                  />
                  <span>
                    <strong>Izinkan Community / Group milik sendiri</strong>
                    <span className="block text-[11px] text-slate-400">
                      Jika pembeli memasang asset di map Community, server otomatis cek ke
                      Roblox apakah Owner Community tersebut benar akun pembeli ini.
                    </span>
                  </span>
                </label>
              </div>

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
                    placeholder="cth: Saweria System Pro"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Kode Produk (untuk Script)
                  </label>
                  <input
                    type="text"
                    value={form.assetCode}
                    onChange={(e) => setForm({ ...form, assetCode: e.target.value })}
                    placeholder="cth: saweria-system (atau all)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Nama Pembeli (otomatis jika cek akun)
                  </label>
                  <input
                    type="text"
                    value={form.buyerName}
                    onChange={(e) => setForm({ ...form, buyerName: e.target.value })}
                    placeholder="cth: RakaDev"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Kontak (Discord / WA)
                  </label>
                  <input
                    type="text"
                    value={form.buyerContact}
                    onChange={(e) =>
                      setForm({ ...form, buyerContact: e.target.value })
                    }
                    placeholder="Opsional"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Masa Berlaku (Kosongkan = Lifetime)
                </label>
                <input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5">
                <p className="text-[11px] font-semibold text-slate-400">
                  Batasan Map Tambahan — OPSIONAL (biarkan kosong agar berlaku di SEMUA map
                  pembeli!)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Khusus Universe ID
                    </label>
                    <input
                      type="text"
                      value={form.allowedUniverseIds}
                      onChange={(e) =>
                        setForm({ ...form, allowedUniverseIds: e.target.value })
                      }
                      placeholder="Kosong = semua map"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Khusus Place ID
                    </label>
                    <input
                      type="text"
                      value={form.allowedPlaceIds}
                      onChange={(e) =>
                        setForm({ ...form, allowedPlaceIds: e.target.value })
                      }
                      placeholder="Kosong = semua map"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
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
                    : "Aktifkan Lisensi Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
