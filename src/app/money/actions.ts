"use server";

import { refresh } from "next/cache";
import { requireSignIn } from "@/lib/auth/session";
import { signInRequired } from "@/lib/auth/token";
import { db } from "@/lib/db";
import * as plaid from "@/lib/plaid/client";
import { openToken, sealToken } from "@/lib/plaid/crypto";
import { syncAllBanks, syncBanksIfStale } from "@/lib/plaid/sync";

type Result = { ok: true; message?: string } | { ok: false; message: string };

/**
 * Real bank data must not sit behind an address anyone can open, so live
 * (production) banks can only be connected once sign-in is turned on.
 * Sandbox banks are fake and are allowed either way.
 */
function connectBlocked(): string | null {
  const env = plaid.plaidEnv();
  if (!env) return "Plaid isn't set up yet: its keys are missing on the server.";
  if (env === "production" && !signInRequired()) {
    return "Turn on sign-in before connecting a real bank, so your transactions aren't open to anyone with the link.";
  }
  return null;
}

/** Starts Plaid's own sign-in window for a bank. */
export async function startConnect(): Promise<{ ok: true; linkToken: string } | { ok: false; message: string }> {
  await requireSignIn();
  const blocked = connectBlocked();
  if (blocked) return { ok: false, message: blocked };
  try {
    return { ok: true, linkToken: await plaid.createLinkToken() };
  } catch (err) {
    console.error("Plaid link token failed:", err);
    return { ok: false, message: "Couldn't reach Plaid. Try again in a minute." };
  }
}

/** Called after the bank sign-in succeeds: keeps the connection and pulls transactions. */
export async function finishConnect(publicToken: string, institution: string): Promise<Result> {
  await requireSignIn();
  const blocked = connectBlocked();
  if (blocked) return { ok: false, message: blocked };
  if (typeof publicToken !== "string" || !/^public-[\w-]{10,200}$/.test(publicToken)) {
    return { ok: false, message: "The bank connection didn't complete." };
  }
  const name = String(institution ?? "").trim().slice(0, 80) || "Bank";
  try {
    const { access_token, item_id } = await plaid.exchangePublicToken(publicToken);
    await (await db()).query(
      `insert into bank_items (item_id, access_token, institution) values ($1, $2, $3)
       on conflict (item_id) do update set access_token = excluded.access_token, institution = excluded.institution`,
      [item_id, sealToken(access_token), name],
    );
    // The first pull can take a while at Plaid; if nothing is ready yet the
    // next refresh (or the daily sync) picks it up.
    await syncAllBanks();
  } catch (err) {
    console.error("Connecting a bank failed:", err);
    return { ok: false, message: "Connected at the bank, but saving the connection failed. Try again." };
  }
  refresh();
  return { ok: true, message: `${name} is connected.` };
}

/** Brings transactions up to date. With stale, only if the last sync is over an hour old. */
export async function refreshBanks(stale = false): Promise<Result> {
  await requireSignIn();
  if (!plaid.plaidEnv()) return { ok: true };
  if (stale) {
    await syncBanksIfStale(60);
    refresh();
    return { ok: true };
  }
  const { failed } = await syncAllBanks();
  refresh();
  return failed.length ? { ok: false, message: `Couldn't update ${failed.join(", ")}.` } : { ok: true, message: "Up to date." };
}

/** Disconnects a bank at Plaid and deletes its accounts and transactions here. */
export async function disconnectBank(itemId: string): Promise<Result> {
  await requireSignIn();
  if (typeof itemId !== "string" || itemId.length > 200) return { ok: false, message: "Unknown bank." };
  const sql = await db();
  const [item] = await sql.query<{ access_token: string }>("select access_token from bank_items where item_id = $1", [itemId]);
  if (!item) return { ok: true };
  try {
    await plaid.removeItem(openToken(item.access_token));
  } catch (err) {
    // Already gone at Plaid is fine; anything else means it may still be billed.
    if (!(err instanceof plaid.PlaidError && err.code === "ITEM_NOT_FOUND")) {
      console.error("Plaid item removal failed:", err);
      return { ok: false, message: "Plaid didn't confirm the disconnect, so nothing was deleted. Try again." };
    }
  }
  await sql.query("delete from bank_items where item_id = $1", [itemId]);
  refresh();
  return { ok: true, message: "Disconnected." };
}
