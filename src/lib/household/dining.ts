import type { DiningCharge } from "./types";

/**
 * Deciding from card charges whether you ate dinner out, so nobody has to say
 * so. Only restaurant and fast-food charges reach here (see the money store).
 *
 * - With a purchase time from the bank: a charge between 4pm and midnight,
 *   local time, is dinner.
 * - Without one (most banks give only the date): a charge of at least
 *   DINNER_MIN_AMOUNT is taken as dinner; smaller ones read as lunch or coffee.
 */
export const DINNER_FROM_HOUR = 16;
export const DINNER_MIN_AMOUNT = 30;

export function isDinnerCharge(c: DiningCharge): boolean {
  if (c.amount <= 0) return false; // refunds
  if (c.at) return new Date(c.at).getHours() >= DINNER_FROM_HOUR;
  return c.amount >= DINNER_MIN_AMOUNT;
}

/** The dinner charge for a local day (YYYY-MM-DD), the largest if several. */
export function dinnerChargeOn(day: string, charges: DiningCharge[]): DiningCharge | undefined {
  return charges
    .filter((c) => c.day === day && isDinnerCharge(c))
    .sort((a, b) => b.amount - a.amount)[0];
}

/** One entry per night eaten out, newest first. */
export function dinnersOut(charges: DiningCharge[]): DiningCharge[] {
  const days = [...new Set(charges.map((c) => c.day))].sort().reverse();
  return days.flatMap((d) => dinnerChargeOn(d, charges) ?? []);
}
