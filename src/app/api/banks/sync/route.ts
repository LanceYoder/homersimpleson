import { connection } from "next/server";
import { syncAllBanks } from "@/lib/plaid/sync";

/**
 * Daily bank sync, called by Vercel (see vercel.json) so transactions stay
 * current even when nobody opens the Money tab. When CRON_SECRET is set,
 * Vercel sends it and anyone else is turned away.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const { updated, failed } = await syncAllBanks();
    return Response.json({ ok: failed.length === 0, updated, failed: failed.length });
  } catch (err) {
    console.error("Daily bank sync failed:", err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
