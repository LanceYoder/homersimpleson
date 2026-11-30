/**
 * Database changes, applied in order the first time the app connects.
 * Add new entries at the end; never edit one that has already run.
 *
 * Row-level security is on with no policies, so the tables are closed to
 * Supabase's public API and only this app's server can read or write them.
 */
export const migrations: Array<{ name: string; sql: string }> = [
  {
    name: "0001_init",
    sql: `
      create table recipes (
        id uuid primary key default gen_random_uuid(),
        title text not null check (length(trim(title)) > 0),
        minutes integer not null check (minutes > 0),
        effort text not null check (effort in ('quick', 'standard', 'involved')),
        url text,
        ingredients jsonb not null default '[]'::jsonb,
        created_at timestamptz not null default now()
      );

      create table planned_meals (
        date date primary key,
        recipe_id uuid not null references recipes (id) on delete cascade
      );

      create table grocery_items (
        id uuid primary key default gen_random_uuid(),
        name text not null check (length(trim(name)) > 0),
        aisle text not null default 'Other',
        done boolean not null default false,
        created_at timestamptz not null default now()
      );

      alter table recipes enable row level security;
      alter table planned_meals enable row level security;
      alter table grocery_items enable row level security;
    `,
  },
  {
    // Wrong passcodes, kept briefly so guessing can be slowed down.
    name: "0002_sign_in_attempts",
    sql: `
      create table sign_in_attempts (
        at timestamptz not null default now()
      );
      alter table sign_in_attempts enable row level security;
    `,
  },
  {
    // One row touched daily by /api/keepalive so the free plan never pauses.
    name: "0003_keepalive",
    sql: `
      create table keepalive (
        id integer primary key check (id = 1),
        pinged_at timestamptz not null default now()
      );
      insert into keepalive (id) values (1);
      alter table keepalive enable row level security;
    `,
  },
  {
    // Bank connections through Plaid. access_token is stored encrypted
    // (src/lib/plaid/crypto.ts); cursor is where the next sync resumes.
    name: "0004_bank_feed",
    sql: `
      create table bank_items (
        item_id text primary key,
        access_token text not null,
        institution text not null,
        cursor text,
        last_synced_at timestamptz,
        last_error text,
        created_at timestamptz not null default now()
      );

      create table bank_accounts (
        account_id text primary key,
        item_id text not null references bank_items (item_id) on delete cascade,
        name text not null,
        mask text,
        type text,
        subtype text,
        balance_current numeric(14, 2),
        balance_available numeric(14, 2),
        balance_limit numeric(14, 2),
        updated_at timestamptz not null default now()
      );

      create table bank_transactions (
        transaction_id text primary key,
        account_id text not null references bank_accounts (account_id) on delete cascade,
        -- Day of purchase (the authorized date when given, else the posted date).
        day date not null,
        at timestamptz,
        name text not null,
        merchant text,
        amount numeric(14, 2) not null,
        pending boolean not null default false,
        category text,
        category_detail text,
        logo_url text
      );
      create index bank_transactions_day on bank_transactions (day desc);

      alter table bank_items enable row level security;
      alter table bank_accounts enable row level security;
      alter table bank_transactions enable row level security;
    `,
  },
];
