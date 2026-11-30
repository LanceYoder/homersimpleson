import { db } from "../db";
import { getAccounts, PlaidError, syncPage, type PlaidTransaction, type SyncPage } from "./client";
import { openToken } from "./crypto";

type StoredItem = { item_id: string; access_token: string; cursor: string | null };

/**
 * Brings one bank's accounts and transactions up to date.
 *
 * All pages are fetched first and written together in one transaction with
 * the new cursor, so an interrupted sync leaves nothing half-written and the
 * next one resumes from the same place. If the bank's data changes mid-way,
 * Plaid asks for the whole pass to restart from the original cursor.
 */
async function syncItem(item: StoredItem): Promise<number> {
  const token = openToken(item.access_token);
  let pages: SyncPage[] = [];
  for (let attempt = 0; ; attempt++) {
    try {
      pages = [];
      let cursor = item.cursor;
      do {
        const page = await syncPage(token, cursor);
        pages.push(page);
        cursor = page.next_cursor;
      } while (pages.at(-1)!.has_more);
      break;
    } catch (err) {
      if (err instanceof PlaidError && err.code === "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" && attempt < 3) continue;
      throw err;
    }
  }

  const last = pages.at(-1)!;
  // Sync only lists accounts when transactions changed, so balances come
  // from the accounts call every time.
  const plaidAccounts = await getAccounts(token);
  // Keep the latest version of each transaction across pages.
  const changed = new Map<string, PlaidTransaction>();
  for (const p of pages) for (const t of [...p.added, ...p.modified]) changed.set(t.transaction_id, t);
  const removed = pages.flatMap((p) => p.removed.map((r) => r.transaction_id));
  for (const id of removed) changed.delete(id);

  const accounts = plaidAccounts.map((a) => ({
    account_id: a.account_id,
    item_id: item.item_id,
    // The short name ("Freedom Flex") reads better on a phone than the official one.
    name: a.name || a.official_name || "Account",
    mask: a.mask ?? null,
    type: a.type ?? null,
    subtype: a.subtype ?? null,
    balance_current: a.balances.current,
    balance_available: a.balances.available,
    balance_limit: a.balances.limit,
  }));
  const known = new Set(accounts.map((a) => a.account_id));
  const rows = [...changed.values()]
    .filter((t) => known.has(t.account_id))
    .map((t) => ({
      transaction_id: t.transaction_id,
      account_id: t.account_id,
      day: t.authorized_date ?? t.date,
      at: t.authorized_datetime ?? t.datetime,
      name: t.name,
      merchant: t.merchant_name,
      amount: t.amount,
      pending: t.pending,
      category: t.personal_finance_category?.primary ?? null,
      category_detail: t.personal_finance_category?.detailed ?? null,
      logo_url: t.logo_url,
    }));

  await (await db()).transaction(async (tx) => {
    if (accounts.length > 0) {
      await tx.query(
        `insert into bank_accounts (account_id, item_id, name, mask, type, subtype, balance_current, balance_available, balance_limit, updated_at)
         select account_id, item_id, name, mask, type, subtype, balance_current, balance_available, balance_limit, now()
         from jsonb_to_recordset($1::text::jsonb) as x(account_id text, item_id text, name text, mask text, type text,
           subtype text, balance_current numeric, balance_available numeric, balance_limit numeric)
         on conflict (account_id) do update set name = excluded.name, mask = excluded.mask, type = excluded.type,
           subtype = excluded.subtype, balance_current = excluded.balance_current,
           balance_available = excluded.balance_available, balance_limit = excluded.balance_limit, updated_at = now()`,
        [JSON.stringify(accounts)],
      );
    }
    if (rows.length > 0) {
      await tx.query(
        `insert into bank_transactions (transaction_id, account_id, day, at, name, merchant, amount, pending, category, category_detail, logo_url)
         select transaction_id, account_id, day, at, name, merchant, amount, pending, category, category_detail, logo_url
         from jsonb_to_recordset($1::text::jsonb) as x(transaction_id text, account_id text, day date, at timestamptz,
           name text, merchant text, amount numeric, pending boolean, category text, category_detail text, logo_url text)
         on conflict (transaction_id) do update set account_id = excluded.account_id, day = excluded.day, at = excluded.at,
           name = excluded.name, merchant = excluded.merchant, amount = excluded.amount, pending = excluded.pending,
           category = excluded.category, category_detail = excluded.category_detail, logo_url = excluded.logo_url`,
        [JSON.stringify(rows)],
      );
    }
    if (removed.length > 0) {
      await tx.query("delete from bank_transactions where transaction_id = any($1::text[])", [removed]);
    }
    // An empty cursor means Plaid has nothing ready yet: start from scratch next time.
    await tx.query(
      "update bank_items set cursor = $2, last_synced_at = now(), last_error = null where item_id = $1",
      [item.item_id, last.next_cursor || null],
    );
  });
  return rows.length;
}

/** Syncs every connected bank; one failing bank does not stop the others. */
export async function syncAllBanks(): Promise<{ updated: number; failed: string[] }> {
  const sql = await db();
  const items = await sql.query<StoredItem & { institution: string }>(
    "select item_id, access_token, cursor, institution from bank_items order by created_at",
  );
  let updated = 0;
  const failed: string[] = [];
  for (const item of items) {
    try {
      updated += await syncItem(item);
    } catch (err) {
      const code = err instanceof PlaidError ? err.code : "SYNC_FAILED";
      console.error(`Bank sync failed for ${item.institution}:`, err);
      failed.push(item.institution);
      await sql.query("update bank_items set last_error = $2 where item_id = $1", [item.item_id, code]);
    }
  }
  return { updated, failed };
}

/** Syncs only when the last sync is older than the given minutes. */
export async function syncBanksIfStale(minutes = 60): Promise<void> {
  const [{ stale }] = await (await db()).query<{ stale: boolean }>(
    `select coalesce(bool_or(last_synced_at is null or last_synced_at < now() - make_interval(mins => $1)), false) as stale
     from bank_items`,
    [minutes],
  );
  if (stale) await syncAllBanks();
}
