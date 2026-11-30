export const AISLES = ["Produce", "Meat and fish", "Fridge", "Bakery", "Pantry", "Frozen", "Household", "Other"] as const;
export type Aisle = (typeof AISLES)[number];

/**
 * Where an item is in the shop, worked out from its name; nobody picks it by
 * hand. Two rules:
 *
 * 1. A word saying how it is kept decides outright: "frozen spinach" is in
 *    Frozen, "canned tomatoes" and "chicken stock" in Pantry.
 * 2. Otherwise the longest matching phrase wins, so "peanut butter" beats
 *    "butter" and "green beans" beats "beans".
 *
 * Plurals match too ("lemons", "tomatoes"). Unknown items go to Other.
 */

const KEPT_AS: Array<[Aisle, string[]]> = [
  ["Frozen", ["frozen"]],
  ["Pantry", ["canned", "tinned", "jarred", "dried", "stock", "broth", "bouillon"]],
];

const PHRASES: Record<Exclude<Aisle, "Other">, string[]> = {
  Produce: [
    "apple", "apricot", "avocado", "banana", "berries", "blackberries", "blueberries", "raspberries", "strawberries",
    "cherries", "clementine", "coconut", "cranberries", "date", "fig", "grape", "grapefruit", "kiwi", "lemon", "lime",
    "mango", "melon", "cantaloupe", "watermelon", "nectarine", "orange", "papaya", "peach", "pear", "persimmon",
    "pineapple", "plum", "pomegranate", "tangerine", "fruit",
    "artichoke", "arugula", "asparagus", "beet", "bok choy", "broccoli", "broccolini", "brussels sprouts", "cabbage",
    "carrot", "cauliflower", "celery", "chard", "collard greens", "corn", "cucumber", "eggplant", "endive", "fennel",
    "garlic", "ginger", "green beans", "green onion", "greens", "jalapeno", "jalapeño", "kale", "leek", "lettuce",
    "romaine", "mushroom", "okra", "onion", "red onion", "parsnip", "peas", "snap peas", "snow peas", "pepper",
    "bell pepper", "chili pepper", "potato", "sweet potato", "yam", "pumpkin", "radish", "rutabaga", "scallion",
    "shallot", "spinach", "sprouts", "squash", "butternut squash", "tomato", "cherry tomatoes", "turnip", "zucchini",
    "salad", "salad mix", "microgreens", "herbs", "basil", "chives", "cilantro", "dill", "mint", "parsley",
    "rosemary", "sage", "thyme", "lemongrass", "veggies", "vegetables",
  ],
  "Meat and fish": [
    "chicken", "chicken breast", "chicken thighs", "wings", "drumsticks", "beef", "ground beef", "steak", "brisket",
    "short ribs", "ribs", "roast", "pork", "pork chops", "pork shoulder", "tenderloin", "lamb", "veal", "duck",
    "turkey", "ground turkey", "sausage", "bratwurst", "hot dog", "bacon", "ham", "prosciutto", "salami", "pepperoni",
    "chorizo", "pancetta", "deli meat", "mince", "meatballs",
    "fish", "salmon", "cod", "halibut", "tilapia", "trout", "sea bass", "snapper", "mahi", "swordfish", "tuna steak",
    "shrimp", "prawns", "scallops", "mussels", "clams", "oysters", "crab", "lobster", "squid", "calamari",
  ],
  Fridge: [
    "milk", "whole milk", "oat milk", "almond milk", "soy milk", "chocolate milk", "half and half", "creamer",
    "cream", "heavy cream", "whipping cream", "sour cream", "creme fraiche", "crème fraîche", "butter", "ghee",
    "yogurt", "yoghurt", "greek yogurt", "kefir", "cheese", "cheddar", "mozzarella", "parmesan", "parmigiano",
    "pecorino", "feta", "goat cheese", "ricotta", "cottage cheese", "cream cheese", "brie", "gruyere", "gruyère",
    "swiss cheese", "provolone", "halloumi", "burrata", "egg", "eggs", "tofu", "tempeh", "hummus", "guacamole",
    "miso", "kimchi", "sauerkraut", "pesto", "fresh pasta", "tortellini", "ravioli", "gnocchi", "juice",
    "orange juice", "lemonade", "kombucha", "dip",
  ],
  Bakery: [
    "bread", "loaf", "sourdough", "baguette", "ciabatta", "focaccia", "rolls", "dinner rolls", "buns",
    "hamburger buns", "hot dog buns", "bagel", "english muffins", "muffin", "croissant", "tortilla", "flour tortillas",
    "corn tortillas", "pita", "naan", "flatbread", "wraps", "brioche", "cake", "pie", "donut", "doughnut", "pastry",
  ],
  Pantry: [
    "rice", "brown rice", "jasmine rice", "arborio", "pasta", "spaghetti", "penne", "rigatoni", "linguine",
    "fettuccine", "orzo", "macaroni", "lasagna", "noodles", "ramen", "udon", "soba", "rice noodles", "couscous",
    "quinoa", "farro", "barley", "polenta", "grits", "oats", "oatmeal", "cereal", "granola",
    "flour", "sugar", "brown sugar", "powdered sugar", "baking soda", "baking powder", "yeast", "vanilla",
    "cornstarch", "cocoa", "chocolate chips", "chocolate", "sprinkles",
    "salt", "black pepper", "peppercorns", "spices", "cumin", "paprika", "smoked paprika", "cinnamon", "nutmeg",
    "turmeric", "chili powder", "chili flakes", "red pepper flakes", "curry powder", "garam masala", "oregano",
    "bay leaves", "cayenne", "coriander", "seasoning", "everything bagel seasoning",
    "oil", "olive oil", "vegetable oil", "canola oil", "sesame oil", "coconut oil", "cooking spray", "vinegar",
    "balsamic", "soy sauce", "tamari", "fish sauce", "oyster sauce", "hoisin", "sriracha", "hot sauce",
    "worcestershire", "ketchup", "mustard", "dijon", "mayo", "mayonnaise", "relish", "bbq sauce", "barbecue sauce",
    "salad dressing", "dressing", "tomato paste", "tomato sauce", "passata", "marinara", "pasta sauce", "salsa",
    "curry paste", "coconut milk", "tahini", "peanut butter", "almond butter", "nutella", "jam", "jelly",
    "preserves", "honey", "maple syrup", "syrup", "molasses",
    "beans", "black beans", "kidney beans", "pinto beans", "cannellini", "chickpeas", "garbanzo", "lentils",
    "split peas", "refried beans", "olives", "capers", "pickles", "artichoke hearts", "sun-dried tomatoes",
    "roasted peppers", "tuna", "sardines", "anchovies", "spam", "soup",
    "breadcrumbs", "panko", "crackers", "chips", "tortilla chips", "pretzels", "popcorn", "cookies", "snacks",
    "nuts", "almonds", "walnuts", "pecans", "cashews", "peanuts", "pistachios", "pine nuts", "seeds",
    "sesame seeds", "chia seeds", "raisins", "dried fruit", "coffee", "tea", "sparkling water", "seltzer", "soda",
    "wine", "beer",
  ],
  Frozen: ["ice cream", "gelato", "sorbet", "popsicles", "ice", "frozen pizza", "waffles", "tater tots", "fries"],
  Household: [
    "soap", "dish soap", "hand soap", "dishwasher tabs", "dishwasher pods", "detergent", "laundry detergent",
    "fabric softener", "dryer sheets", "bleach", "cleaner", "all-purpose cleaner", "disinfecting wipes", "wipes",
    "sponges", "paper towels", "toilet paper", "tissues", "kleenex", "napkins", "foil", "aluminum foil",
    "plastic wrap", "cling film", "parchment paper", "wax paper", "ziploc", "zip bags", "sandwich bags",
    "trash bags", "bin bags", "garbage bags", "batteries", "light bulbs", "candles", "shampoo", "conditioner",
    "body wash", "toothpaste", "toothbrush", "floss", "mouthwash", "deodorant", "razors", "lotion", "sunscreen",
    "cotton pads", "q-tips", "band-aids", "vitamins", "pet food", "cat food", "dog food", "cat litter",
  ],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Matches the phrase as whole words, also in the plural. */
const phraseRe = (p: string) => new RegExp(`(^|[^\\p{L}])${escape(p)}(e?s)?(?![\\p{L}])`, "iu");

const KEPT_AS_RES = KEPT_AS.map(([aisle, words]) => [aisle, words.map(phraseRe)] as const);
const PHRASE_RES = Object.entries(PHRASES).flatMap(([aisle, phrases]) =>
  phrases.map((p) => ({ aisle, length: p.length, re: phraseRe(p) })),
);

/** A best guess at where an item is in the shop, from its name. */
export function guessAisle(name: string): string {
  for (const [aisle, res] of KEPT_AS_RES) if (res.some((re) => re.test(name))) return aisle;
  let best: { aisle: string; length: number } | null = null;
  for (const p of PHRASE_RES) if (p.re.test(name) && (!best || p.length > best.length)) best = p;
  return best?.aisle ?? "Other";
}
