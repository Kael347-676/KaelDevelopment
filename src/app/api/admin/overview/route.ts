import { NextResponse } from "next/server";
import { isAuthenticated, isUsingDefaultPassword } from "@/lib/auth";
import { getStorageInfo, readStore, toPublicBridge } from "@/lib/storage";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await readStore();
  const activeLicenses = store.licenses.filter((l) => l.status === "active").length;
  const totalVerifications = store.licenses.reduce(
    (sum, l) => sum + (l.verifyCount || 0),
    0
  );
  const totalDonationsAmount = store.donations
    .filter((d) => !d.isTest)
    .reduce((sum, d) => sum + d.amount, 0);
  const totalDonationsCount = store.donations.filter((d) => !d.isTest).length;

  return NextResponse.json({
    storage: getStorageInfo(),
    usingDefaultPassword: isUsingDefaultPassword(),
    stats: {
      totalLicenses: store.licenses.length,
      activeLicenses,
      totalVerifications,
      totalBridges: store.bridges.length,
      activeBridges: store.bridges.filter((b) => b.enabled).length,
      totalDonationsCount,
      totalDonationsAmount,
      allEventsCount: store.donations.length,
    },
    licenses: store.licenses,
    bridges: store.bridges.map(toPublicBridge),
    donations: store.donations.slice(0, 60),
    logs: store.logs.slice(0, 80),
  });
}
