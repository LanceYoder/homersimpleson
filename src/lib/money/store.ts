import { connection } from "next/server";
import { requireSignIn } from "../auth/session";
import { db } from "../db";
import { ISO_AT } from "../household/store";
import { plaidEnv } from "../plaid/client";

export type Bank = { itemId: string; institution: string; lastSyncedAt: string | null; lastError: string | null };
export type Account = {
  id: string;
  itemId: string;
  name: string;
  mask: string | null;
  type: string | null;
  current: number | null;
  available: number | null;
};
export type Transaction = {
  id: string;
  day: string;
  at: string | null;
  merchant: string;
  amount: number;
  pending: boolean;
  category: string | null;
  categoryDetail: string | null;
  account: string;
};
export type MoneyData = {
  /** Null when the Plaid keys are not set yet. */
  env: "sandbox" | "production" | null;
  banks: Bank[];
  accounts: Account[];
  transactions: Transaction[];
};

/** Everything the Money screen shows: connections, balances, the last 60 days. */
export async function loadMoney(): Promise<MoneyData> {
  await connection();
  await requireSignIn();
  const sql = await db();
  const [banks, accounts, transactions] = await Promise.all([
    sql.query<Bank>(
      `select item_id as "itemId", institution, ${iso("last_synced_at")} as "lastSyncedAt", last_error as "lastError"
       from bank_items order by created_at`,
    ),
    sql.query<Account>(
      `select account_id as id, item_id as "itemId", name, mask, type,
         balance_current::float8 as current, balance_available::float8 as available
       from bank_accounts order by type, name`,
    ),
    sql.query<Transaction>(
      `select t.transaction_id as id, to_char(t.day, 'YYYY-MM-DD') as day, ${ISO_AT} as at,
         coalesce(t.merchant, t.name) as merchant, t.amount::float8 as amount, t.pending,
         t.category, t.category_detail as "categoryDetail", a.name || coalesce(' ··' || a.mask, '') as account
       from bank_transactions t join bank_accounts a using (account_id)
       where t.day >= current_date - 60
       order by t.day desc, t.at desc nulls last, t.transaction_id`,
    ),
  ]);
  return { env: plaidEnv(), banks, accounts, transactions };
}

function iso(column: string) {
  return `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
}
