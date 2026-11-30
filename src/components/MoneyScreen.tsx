"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { disconnectBank, finishConnect, refreshBanks, startConnect } from "@/app/money/actions";
import { dinnersOut } from "@/lib/household/dining";
import type { DiningCharge } from "@/lib/household/types";
import type { Account, MoneyData, Transaction } from "@/lib/money/store";
import { button, Card, money, quietButton, Screen, Tag, time } from "./ui";

const DINING = new Set(["FOOD_AND_DRINK_RESTAURANT", "FOOD_AND_DRINK_FAST_FOOD"]);

export function MoneyScreen({ data }: { data: MoneyData }) {
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hasBanks = data.banks.length > 0;

  // Opening the tab tops up transactions if the last sync is over an hour old.
  useEffect(() => {
    if (hasBanks) startTransition(() => void refreshBanks(true));
  }, [hasBanks]);

  const recentDinners = useMemo(() => {
    const charges: DiningCharge[] = data.transactions
      .filter((t) => t.categoryDetail && DINING.has(t.categoryDetail))
      .map((t) => ({ id: t.id, day: t.day, merchant: t.merchant, amount: t.amount, at: t.at ?? undefined, account: t.account }));
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    return dinnersOut(charges).filter((c) => new Date(`${c.day}T12:00`) >= cutoff);
  }, [data.transactions]);
  const dinnerIds = new Set(recentDinners.map((c) => c.id));

  const run = (work: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const result = await work();
      setNote(result.message ?? null);
    });

  return (
    <Screen>
      <header className="flex items-end justify-between px-1 pt-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Money</h1>
          <p className="text-sm text-muted">
            {hasBanks
              ? `${data.accounts.length} ${data.accounts.length === 1 ? "account" : "accounts"}`
              : "No banks connected"}
          </p>
        </div>
        {data.env === "sandbox" && (
          <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">Test banks</span>
        )}
      </header>

      {note && (
        <p role="status" className="px-1 text-sm">
          {note}
        </p>
      )}

      {!data.env ? (
        <Card label="Bank feed">
          <p className="text-sm text-muted">
            Plaid isn&rsquo;t set up yet. Once its keys are added to the server, you can connect your banks here.
          </p>
        </Card>
      ) : (
        <Card label="Banks">
          {hasBanks && (
            <ul className="mb-3 flex flex-col divide-y divide-line">
              {data.banks.map((b) => (
                <li key={b.itemId} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                  <span className="min-w-0">
                    <span className="block font-medium">{b.institution}</span>
                    <span className="block text-sm text-muted">
                      {b.lastError
                        ? "Last update failed"
                        : b.lastSyncedAt
                          ? `Updated ${new Date(b.lastSyncedAt).toLocaleDateString([], { month: "short", day: "numeric" })} at ${time(b.lastSyncedAt)}`
                          : "Waiting for first update"}
                    </span>
                  </span>
                  <button
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(`Disconnect ${b.institution}? Its accounts and transactions will be removed from Homer.`)) {
                        run(() => disconnectBank(b.itemId));
                      }
                    }}
                    className="min-h-11 shrink-0 px-2 text-sm text-muted underline-offset-4 hover:underline"
                  >
                    Disconnect
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <ConnectButton disabled={pending} onResult={setNote} primary={!hasBanks} />
            {hasBanks && (
              <button disabled={pending} onClick={() => run(() => refreshBanks())} className={quietButton}>
                {pending ? "Updating…" : "Update now"}
              </button>
            )}
          </div>
        </Card>
      )}

      {data.accounts.length > 0 && <AccountsCard accounts={data.accounts} />}

      {hasBanks && (
        <Card label="Dinners out, last 30 days">
          {recentDinners.length === 0 ? (
            <p className="text-sm text-muted">None found in your card charges.</p>
          ) : (
            <>
              <p className="text-lg font-semibold">
                {recentDinners.length} {recentDinners.length === 1 ? "night" : "nights"} ·{" "}
                {money(recentDinners.reduce((sum, c) => sum + c.amount, 0))}
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {recentDinners.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {new Date(`${c.day}T12:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}{" "}
                      · {c.merchant}
                    </span>
                    <span className="tabular-nums">{money(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      {data.transactions.length > 0 && <TransactionsCard transactions={data.transactions} dinnerIds={dinnerIds} />}
    </Screen>
  );
}

function AccountsCard({ accounts }: { accounts: Account[] }) {
  return (
    <Card label="Accounts">
      <ul className="flex flex-col divide-y divide-line">
        {accounts.map((a) => {
          const credit = a.type === "credit" || a.type === "loan";
          return (
            <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="min-w-0 truncate">
                {a.name}
                {a.mask && <span className="text-muted"> ··{a.mask}</span>}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                {a.current === null ? "—" : money(a.current)}
                {credit && <span className="block text-xs text-muted">owed</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function TransactionsCard({ transactions, dinnerIds }: { transactions: Transaction[]; dinnerIds: Set<string> }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? transactions : transactions.slice(0, 40);
  const days = [...new Set(shown.map((t) => t.day))];
  return (
    <Card label="Recent transactions">
      <div className="flex flex-col gap-4">
        {days.map((day) => (
          <section key={day}>
            <h3 className="text-sm text-muted">
              {new Date(`${day}T12:00`).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}
            </h3>
            <ul className="mt-1 flex flex-col gap-1.5">
              {shown
                .filter((t) => t.day === day)
                .map((t) => (
                  <li key={t.id} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate">{t.merchant}</span>
                      <span className="block truncate text-xs text-muted">{t.account}</span>
                    </span>
                    <span className="flex shrink-0 items-baseline gap-2">
                      {dinnerIds.has(t.id) && <Tag>Dinner out</Tag>}
                      {t.pending && <Tag>Pending</Tag>}
                      <span className="tabular-nums">{t.amount < 0 ? `+${money(-t.amount)}` : money(t.amount)}</span>
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      {!showAll && transactions.length > shown.length && (
        <button onClick={() => setShowAll(true)} className={`${quietButton} mt-4`}>
          Show all {transactions.length}
        </button>
      )}
    </Card>
  );
}

/** Plaid's own sign-in window, loaded from Plaid on first use as Plaid requires. */
type PlaidHandler = { open: () => void; destroy: () => void };
type PlaidGlobal = {
  create: (options: {
    token: string;
    onSuccess: (publicToken: string, metadata: { institution: { name: string } | null }) => void;
    onExit: (error: unknown) => void;
  }) => PlaidHandler;
};

function loadPlaid(): Promise<PlaidGlobal> {
  const w = window as unknown as { Plaid?: PlaidGlobal };
  if (w.Plaid) return Promise.resolve(w.Plaid);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    script.onload = () => (w.Plaid ? resolve(w.Plaid) : reject(new Error("Plaid did not load")));
    script.onerror = () => reject(new Error("Plaid did not load"));
    document.head.appendChild(script);
  });
}

function ConnectButton({ disabled, onResult, primary }: { disabled: boolean; onResult: (m: string | null) => void; primary: boolean }) {
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const connect = async () => {
    setBusy(true);
    onResult(null);
    try {
      const start = await startConnect();
      if (!start.ok) {
        onResult(start.message);
        setBusy(false);
        return;
      }
      const Plaid = await loadPlaid();
      const handler = Plaid.create({
        token: start.linkToken,
        onSuccess: (publicToken, metadata) => {
          onResult("Connecting and fetching transactions…");
          startTransition(async () => {
            const result = await finishConnect(publicToken, metadata.institution?.name ?? "Bank");
            onResult(result.message ?? null);
            setBusy(false);
            handler.destroy();
          });
        },
        onExit: () => {
          setBusy(false);
          handler.destroy();
        },
      });
      handler.open();
    } catch {
      onResult("Couldn't open the bank sign-in. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <button disabled={disabled || busy} onClick={connect} className={primary ? button : quietButton}>
      {busy ? "Connecting…" : primary ? "Connect a bank" : "Connect another"}
    </button>
  );
}
