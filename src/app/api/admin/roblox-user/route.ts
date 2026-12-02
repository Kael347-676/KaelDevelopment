import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { resolveRobloxUser } from "@/lib/roblox";

export async function GET(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json(
      { ok: false, error: "Masukkan User ID atau Username Roblox." },
      { status: 400 }
    );
  }

  const user = await resolveRobloxUser(q);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Akun Roblox tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, user });
}
