import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieConfig,
  verifyPassword,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = typeof body.password === "string" ? body.password : "";

    if (!verifyPassword(password)) {
      return NextResponse.json(
        { ok: false, error: "Password admin salah." },
        { status: 401 }
      );
    }

    const token = createSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format request tidak valid." },
      { status: 400 }
    );
  }
}
