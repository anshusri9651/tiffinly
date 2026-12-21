import { advancedModules, advancedSchema } from "./advanced.js";
export const roles = [
  "Admin",
  "Manager",
  "Accountant",
  "Kitchen Manager",
  "Kitchen Staff",
  "Delivery Manager",
  "Delivery Personnel",
];
export const actions = [
  "View",
  "Create",
  "Edit",
  "Archive",
  "Approve",
  "Export",
];
export const states = [
  "Pending",
  "Confirmed",
  "Payment Pending",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Refunded",
];
export const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const types = ["Lunch", "Dinner", "Both"];
export const modules = [
  "Overview",
  "Orders",
  "Subscriptions",
  "Customers",
  "Menu",
  "Zones",
  "Kitchen",
  "Inventory",
  "Stock",
  "Delivery",
  "Finance",
  "Staff",
  "Work",
  "Support",
  "Coupons",
  "Holidays",
  "Settings",
  "Permissions",
  ...advancedModules,
  "Audit",
];
export const schema = {
  ...advancedSchema,
  Customers: { name: "text", phone: "tel", notes: "optional" },
  Menu: {
    name: "text",
    category: "text",
    meal: types,
    day: ["Every day", ...days],
    date: "optionalDate",
    contents: "text",
    price: "number",
    specialPrice: "optionalNumber",
    special: "optional",
    customizeBase: "optionalNumber",
    ingredients: "optional",
    photo: "image",
  },
  Zones: {
    name: "text",
    pincodes: "text",
    charge: "number",
    minimum: "number",
    lunch: "text",
    dinner: "text",
  },
  Inventory: {
    name: "text",
    unit: "text",
    minimum: "number",
    supplier: "optional",
  },
  Stock: {
    ingredient: "Inventory",
    movement: [
      "Opening",
      "Purchase",
      "Consumption",
      "Wastage",
      "Increase",
      "Decrease",
    ],
    quantity: "number",
    supplier: "optional",
    cost: "optionalNumber",
    reason: "text",
  },
  Finance: {
    category: [
      "Grocery",
      "Supplier payment",
      "Salary",
      "Advance",
      "Delivery",
      "Rent",
      "Electricity",
      "Gas",
      "Packaging",
      "Other",
      "Transfer",
    ],
    amount: "number",
    method: ["Cash", "Bank"],
    party: "text",
    reason: "text",
  },
  Staff: {
    name: "text",
    phone: "tel",
    role: roles,
    area: "optional",
    salary: "number",
  },
  Work: {
    employee: "Staff",
    date: "date",
    type: ["Present", "Absent", "Leave", "Assignment", "Completed"],
    details: "text",
  },
  Support: {
    type: ["Feedback", "Complaint", "Help", "Pause", "Resume"],
    details: "text",
  },
  Coupons: { code: "text", discount: "number", expires: "date" },
  Holidays: { date: "date", reason: "text" },
  Settings: {
    phone: "optional",
    cod: ["Enabled", "Disabled"],
    cancelHours: "number",
    referralDiscount: "number",
  },
  Permissions: {
    role: roles,
    module: modules.filter((x) => !["Permissions", "Audit"].includes(x)),
    rights: "rights",
  },
};
export const ist = (n = Date.now()) =>
  new Date(n + 19800000).toISOString().slice(0, 10);
export const add = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export const available = (m, d, t) =>
  m.diet === "Veg" &&
  !m.retired &&
  !m.archived &&
  (m.date
    ? m.date === d
    : m.day === "Every day" || days[new Date(d).getUTCDay()] === m.day) &&
  (m.meal === "Both" || m.meal === t);
export const price = (m) => m.specialPrice || m.price;
export const sum = (a, k = "amount") =>
  Math.round(a.reduce((v, x) => v + Number(x[k] || 0), 0) * 100) / 100;
export function grant(role, module, action, rules = []) {
  if (role === "Owner") return true;
  if (!roles.includes(role) || ["Permissions", "Audit"].includes(module))
    return false;
  let rule = rules.find(
    (x) => x.role === role && x.module === module && !x.archived,
  );
  if (rule) return rule.rights.includes(action);
  if (advancedModules.includes(module)) {
    const business = ["Admin", "Manager"].includes(role);
    if (
      [
        "Rewards",
        "MealChanges",
        "Preferences",
        "Favorites",
        "Ratings",
        "Households",
      ].includes(module)
    )
      return business && ["View", "Export"].includes(action);
    if (["CashChecks", "CostProfiles", "MealCosts"].includes(module))
      return (
        (role === "Accountant" || role === "Admin") &&
        (module !== "CashChecks" ||
          ["View", "Export", "Approve"].includes(action))
      );
    if (module === "RewardRules") return role === "Admin";
    return (
      business ||
      (module === "MealOptions" &&
        role.startsWith("Kitchen") &&
        action === "View")
    );
  }
  if (["Staff", "Settings"].includes(module)) return false;
  if (role === "Admin") return true;
  if (role === "Manager") return !["Finance"].includes(module);
  if (role === "Accountant")
    return (
      ["Finance", "Overview"].includes(module) ||
      (["Orders", "Subscriptions", "Customers"].includes(module) &&
        action === "View")
    );
  if (role.startsWith("Kitchen"))
    return (
      ["Kitchen", "Inventory", "Stock"].includes(module) &&
      (role.endsWith("Manager") || ["View", "Edit"].includes(action))
    );
  return (
    role.startsWith("Delivery") &&
    module === "Delivery" &&
    ["View", "Edit", "Approve"].includes(action)
  );
}
