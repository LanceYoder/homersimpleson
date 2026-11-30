/**
 * The few Plaid API calls the app makes, over plain HTTPS. Keys come from the
 * environment: PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV ("sandbox" for
 * fake test banks, "production" for real ones).
 */

const HOSTS = { sandbox: "https://sandbox.plaid.com", production: "https://production.plaid.com" } as const;
export type PlaidEnv = keyof typeof HOSTS;

export function plaidEnv(): PlaidEnv | null {
  const env = process.env.PLAID_ENV ?? "sandbox";
  if (!(env in HOSTS) || !process.env.PLAID_CLIENT_ID || !process.env.PLAID_SECRET) return null;
  return env as PlaidEnv;
}

export class PlaidError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const env = plaidEnv();
  if (!env) throw new PlaidError("NOT_CONFIGURED", "Plaid keys are not set");
  const res = await fetch(HOSTS[env] + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID!,
      "PLAID-SECRET": process.env.PLAID_SECRET!,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Plaid's message is safe to log: it never echoes the keys or tokens.
    throw new PlaidError(json.error_code ?? `HTTP_${res.status}`, json.error_message ?? res.statusText);
  }
  return json as T;
}

export async function createLinkToken(): Promise<string> {
  const { link_token } = await call<{ link_token: string }>("/link/token/create", {
    client_name: "Homer",
    language: "en",
    country_codes: ["US"],
    products: ["transactions"],
    // One household, so one fixed user id (Plaid asks for no personal details here).
    user: { client_user_id: "household" },
    transactions: { days_requested: 730 },
  });
  return link_token;
}

export async function exchangePublicToken(publicToken: string) {
  return call<{ access_token: string; item_id: string }>("/item/public_token/exchange", { public_token: publicToken });
}

/** Disconnects a bank at Plaid, which also stops it counting toward billing. */
export async function removeItem(accessToken: string) {
  await call("/item/remove", { access_token: accessToken });
}

export type PlaidAccount = {
  account_id: string;
  name: string;
  official_name?: string | null;
  mask?: string | null;
  type?: string;
  subtype?: string | null;
  balances: { current: number | null; available: number | null; limit: number | null };
};

/** Accounts with balances as Plaid last saw them (free; updated about daily). */
export async function getAccounts(accessToken: string): Promise<PlaidAccount[]> {
  const { accounts } = await call<{ accounts: PlaidAccount[] }>("/accounts/get", { access_token: accessToken });
  return accounts;
}

export type PlaidTransaction = {
  transaction_id: string;
  account_id: string;
  amount: number;
  date: string;
  authorized_date: string | null;
  authorized_datetime: string | null;
  datetime: string | null;
  name: string;
  merchant_name: string | null;
  pending: boolean;
  logo_url: string | null;
  personal_finance_category: { primary: string; detailed: string } | null;
};

export type SyncPage = {
  added: PlaidTransaction[];
  modified: PlaidTransaction[];
  removed: { transaction_id: string }[];
  accounts: PlaidAccount[];
  next_cursor: string;
  has_more: boolean;
};

export async function syncPage(accessToken: string, cursor: string | null): Promise<SyncPage> {
  return call<SyncPage>("/transactions/sync", {
    access_token: accessToken,
    ...(cursor ? { cursor } : {}),
    count: 500,
    options: { personal_finance_category_version: "v2" },
  });
}
