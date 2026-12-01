"use client";

import { useState } from "react";
import { Shield, Lock, ArrowRight, Sparkles, AlertTriangle } from "lucide-react";

interface LoginViewProps {
  usingDefaultPassword: boolean;
}

export function LoginView({ usingDefaultPassword }: LoginViewProps) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Login gagal.");
        setLoading(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090d16] px-4 py-12">
      {/* Background glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative w-full max-w-md rounded-2xl border border-slate-800/80 bg-slate-900/80 p-8 shadow-2xl backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              BloxBridge Studio
            </h1>
            <p className="text-xs text-slate-400">
              Roblox Asset Licensing & Saweria Bridge
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-slate-300">
          Masuk ke panel admin untuk mengelola kunci lisensi asset Roblox dan
          menghubungkan notifikasi donasi Saweria ke map kamu.
        </p>

        {usingDefaultPassword && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              Mode lokal/default aktif. Password default:{" "}
              <code className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono font-semibold text-amber-100">
                admin123
              </code>
              . Ganti lewat env <code className="font-mono">ADMIN_PASSWORD</code> saat
              deploy ke Vercel.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Password Admin
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password admin..."
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Memverifikasi..." : "Masuk ke Dashboard"}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
          <span>Siap untuk Vercel + Roblox Open Cloud & HttpService</span>
        </div>
      </div>
    </div>
  );
}
