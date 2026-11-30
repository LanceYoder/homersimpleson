import type { Metadata } from "next";
import { Suspense } from "react";
import { MoneyScreen } from "@/components/MoneyScreen";
import { Screen } from "@/components/ui";
import { loadMoney } from "@/lib/money/store";

export const metadata: Metadata = { title: "Money · Homer" };

async function Loaded() {
  return <MoneyScreen data={await loadMoney()} />;
}

export default function MoneyPage() {
  return (
    <Suspense fallback={<Screen />}>
      <Loaded />
    </Suspense>
  );
}
