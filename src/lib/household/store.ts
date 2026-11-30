import { connection } from "next/server";
import { requireSignIn } from "../auth/session";
import { db } from "../db";
import type { DiningCharge, GroceryItem, PlannedMeal, Recipe, StoredData } from "./types";

/** Everything the app keeps itself, read fresh for each request. */
export async function loadStored(): Promise<StoredData> {
  await connection();
  await requireSignIn();
  const sql = await db();
  const [recipes, mealPlan, groceries, diningCharges] = await Promise.all([
    sql.query<Recipe>("select id, title, minutes, effort, url, ingredients from recipes order by lower(title)"),
    sql.query<PlannedMeal>(
      `select to_char(date, 'YYYY-MM-DD') as date, recipe_id as "recipeId"
       from planned_meals where date >= current_date - 2 order by date`,
    ),
    sql.query<GroceryItem>("select id, name, aisle, done from grocery_items order by created_at, name"),
    loadDiningCharges(sql),
  ]);
  return {
    recipes: recipes.map((r) => ({ ...r, url: r.url ?? undefined })),
    mealPlan,
    groceries,
    diningCharges,
  };
}

/** Restaurant and fast-food charges from the last three weeks. */
async function loadDiningCharges(sql: Awaited<ReturnType<typeof db>>): Promise<DiningCharge[]> {
  const rows = await sql.query<DiningCharge & { at: string | null }>(
    `select t.transaction_id as id, to_char(t.day, 'YYYY-MM-DD') as day, coalesce(t.merchant, t.name) as merchant,
       t.amount::float8 as amount, ${ISO_AT} as at, a.name || coalesce(' ··' || a.mask, '') as account
     from bank_transactions t join bank_accounts a using (account_id)
     where t.category_detail in ('FOOD_AND_DRINK_RESTAURANT', 'FOOD_AND_DRINK_FAST_FOOD')
       and t.day >= current_date - 21
     order by t.day desc`,
  );
  return rows.map((r) => ({ ...r, at: r.at ?? undefined }));
}

/** A transaction's purchase time as an ISO string every browser parses. */
export const ISO_AT = `to_char(t.at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
