import { describe, expect, it } from "vitest";
import { guessAisle } from "./aisles";

const cases: Array<[string, string]> = [
  // Everyday items
  ["Lemons", "Produce"],
  ["Tomatoes", "Produce"],
  ["Sweet potatoes", "Produce"],
  ["Fresh basil", "Produce"],
  ["Bell peppers", "Produce"],
  ["Green beans", "Produce"],
  ["Chicken thighs", "Meat and fish"],
  ["Ground beef", "Meat and fish"],
  ["Salmon fillets", "Meat and fish"],
  ["Oat milk", "Fridge"],
  ["Eggs", "Fridge"],
  ["Greek yogurt", "Fridge"],
  ["Cream cheese", "Fridge"],
  ["Sourdough", "Bakery"],
  ["Hamburger buns", "Bakery"],
  ["Spaghetti", "Pantry"],
  ["Olive oil", "Pantry"],
  ["Black beans", "Pantry"],
  ["Paper towels", "Household"],
  ["Dish soap", "Household"],
  ["Ice cream", "Frozen"],
  // How it is kept decides
  ["Frozen spinach", "Frozen"],
  ["Frozen peas", "Frozen"],
  ["Canned tomatoes", "Pantry"],
  ["Beef stock", "Pantry"],
  ["Chicken broth", "Pantry"],
  ["Dried oregano", "Pantry"],
  // The longer, more specific phrase wins
  ["Peanut butter", "Pantry"],
  ["Coconut milk", "Pantry"],
  ["Black pepper", "Pantry"],
  ["Sour cream", "Fridge"],
  ["Chocolate milk", "Fridge"],
  // Whole words only
  ["Pineapple", "Produce"],
  ["Batteries", "Household"],
  ["Birthday card", "Other"],
];

describe("guessAisle", () => {
  it.each(cases)("%s → %s", (name, aisle) => {
    expect(guessAisle(name)).toBe(aisle);
  });
});
