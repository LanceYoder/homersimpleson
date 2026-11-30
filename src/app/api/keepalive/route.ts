import { connection } from "next/server";
import { db } from "@/lib/db";

/**
 * Called once a day by Vercel (see vercel.json) so the database always has
 * recent activity: Supabase's free plan pauses a project after a week without
 * any. It records the time of the call and returns nothing else, so it is
 * safe to leave open without sign-in.
 */
export async function GET() {
  await connection();
  try {
    await (await db()).query(
      "insert into keepalive (id) values (1) on conflict (id) do update set pinged_at = now()",
    );
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Keep-alive could not reach the database:", err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
