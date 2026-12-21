export const advancedModules = [
  "MealOptions",
  "RewardRules",
  "Rewards",
  "MealChanges",
  "Preferences",
  "Favorites",
  "Ratings",
  "Households",
  "Corporate",
  "KitchenDiary",
  "CostProfiles",
  "MealCosts",
  "CashChecks",
];
export const advancedSchema = {
  MealOptions: {
    name: "text",
    group: [
      "Roti",
      "Rice",
      "Dal",
      "Vegetable",
      "Salad",
      "Curd",
      "Dessert",
      "Add-on",
    ],
    price: "number",
    maximum: "number",
    ingredient: "optional",
    grams: "optionalNumber",
  },
  RewardRules: {
    name: "text",
    purchasePoints: "number",
    referralPoints: "number",
    birthdayPoints: "number",
    renewalPoints: "number",
    couponPoints: "number",
    couponValue: "number",
    couponDays: "number",
  },
  CostProfiles: {
    name: "text",
    lunchCapacity: "number",
    dinnerCapacity: "number",
    prepMinutes: "number",
    packaging: "number",
    labour: "number",
    delivery: "number",
  },
  MealCosts: {
    order: "Orders",
    food: "number",
    packaging: "number",
    labour: "number",
    delivery: "number",
    reason: "text",
  },
  KitchenDiary: {
    title: "text",
    date: "date",
    type: ["Kitchen diary", "Festival menu", "Thank you"],
    details: "text",
    visibility: ["Draft", "Published"],
  },
};
export const personalModules = [
  "Rewards",
  "MealChanges",
  "Preferences",
  "Favorites",
  "Ratings",
  "Households",
  "Corporate",
];
export const spices = ["Kitchen standard", "Mild", "Medium", "Hot"];
export const slotTime = (date, slot) =>
  Date.parse(date + "T" + slot + ":00+05:30");
export const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

export function scheduledMeals(plan, date) {
  const regular =
    date >= plan.start && date <= plan.end && !plan.skips?.includes(date)
      ? plan.meals.filter(
          (meal) =>
            !plan.moves?.some(
              (move) => move.from === date && move.meal === meal,
            ),
        )
      : [];
  return [
    ...regular,
    ...(plan.moves || [])
      .filter((move) => move.to === date)
      .map((move) => move.meal),
  ];
}
export const lastService = (plan) =>
  [plan.end, ...(plan.moves || []).map((move) => move.to)].sort().at(-1);

export function recipe(ingredients, options = [], quantity = 1) {
  const totals = Object.create(null);
  for (const part of (ingredients || "").split(",")) {
    const [name, grams] = part.split(":");
    if (name?.trim() && Number(grams) > 0) totals[name.trim()] = Number(grams);
  }
  for (const item of options) {
    if (item.ingredient && item.grams)
      totals[item.ingredient] =
        (totals[item.ingredient] || 0) + item.grams * item.quantity;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([name, grams]) => [name, grams * quantity]),
  );
}
export function ingredientsReport(meals, inventory, stock) {
  const required = Object.create(null);
  for (const order of meals) {
    const portions = order.quantity || 1;
    for (const [name, grams] of Object.entries(
      recipe(order.ingredients, order.extras, portions),
    ))
      required[name] = (required[name] || 0) + grams;
  }
  return Object.entries(required).map(([name, grams]) => {
    const ingredient = inventory.find(
      (i) => i.name.trim().toLowerCase() === name.toLowerCase(),
    );
    const scale = { g: 1, gram: 1, grams: 1, kg: 1000 }[
      ingredient?.unit?.toLowerCase()
    ];
    const recent =
      ingredient &&
      stock
        .filter(
          (s) =>
            s.ingredient === ingredient.id &&
            s.movement === "Purchase" &&
            s.cost > 0,
        )
        .sort((a, b) => b.created.localeCompare(a.created))[0];
    const available = scale ? (ingredient.balance || 0) * scale : null;
    const unitCost =
      recent && scale ? recent.cost / (recent.quantity * scale) : null;
    return {
      name,
      grams,
      available,
      shortfall: available === null ? null : Math.max(0, grams - available),
      unitCost,
      cost: unitCost === null ? null : grams * unitCost,
    };
  });
}
export const pointsBalance = (rows) =>
  rows.reduce((total, row) => total + row.points, 0);
