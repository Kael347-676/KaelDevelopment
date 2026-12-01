import { NextResponse } from "next/server";
import { isAuthenticated, isUsingDefaultPassword } from "@/lib/auth";

export async function GET() {
  const authenticated = await isAuthenticated();
  return NextResponse.json({
    authenticated,
    usingDefaultPassword: isUsingDefaultPassword(),
  });
}
