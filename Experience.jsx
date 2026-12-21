import React, { useState } from "react";
import { add, available, price, sum } from "./shared.js";
import {
  ingredientsReport,
  scheduledMeals,
  slotTime,
  spices,
} from "./advanced.js";
const currency = (value) =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(value);
export const prettyDate = (value) =>
  new Date(value + "T12:00:00+05:30").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

export function WeeklyCalendar({ menu, today, holidays, onOrder }) {
  const [day, setDay] = useState(today);
  return (
    <section className="wrap section" id="menu">
      <h2>Weekly menu calendar</h2>
      <div className="week-days">
        {Array.from({ length: 7 }, (_, i) => add(today, i)).map((date) => (
          <button
            key={date}
            aria-pressed={date === day}
            className={date === day ? "" : "secondary"}
            onClick={() => setDay(date)}
          >
            {prettyDate(date)}
          </button>
        ))}
      </div>
      {["Lunch", "Dinner"].map((meal) => {
        const items = holidays.some((h) => !h.archived && h.date === day)
          ? []
          : menu.filter((m) => available(m, day, meal));
        return (
          <section className="weekly-service" key={meal}>
            <h3>
              {meal} · {prettyDate(day)}
            </h3>
            {items.length ? (
              <div className="cards">
                {items.map((m) => (
                  <article key={m.id}>
                    <img
                      className="weekly-photo"
                      src={m.photo || "/thali.jpg"}
                      alt={m.name}
                      loading="lazy"
                    />
                    <div className="pad">
                      <h3>{m.name}</h3>
                      <p>{m.contents}</p>
                      {m.special && (
                        <p>
                          <b>{m.special}</b>
                        </p>
                      )}
                      <p>{currency(price(m))} · Available</p>
                      <button onClick={() => onOrder(m, day, meal)}>
                        Order {meal.toLowerCase()}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p>No {meal.toLowerCase()} available.</p>
            )}
          </section>
        );
      })}
    </section>
  );
}
export function MealBuilder({ options, previous, preference, menu }) {
  const [style, setStyle] = useState(
    previous?.custom && menu.customizeBase > 0 ? "custom" : "standard",
  );
  const [amounts, setAmounts] = useState(() =>
    Object.fromEntries(
      (previous?.extras || []).map((item) => [item.id, item.quantity]),
    ),
  );
  const extras = sum(
    options.map((option) => ({
      amount: (amounts[option.id] || 0) * option.price,
    })),
  );
  return (
    <details className="summary-box">
      <summary>Build your own tiffin</summary>
      {menu.customizeBase > 0 && (
        <label>
          Meal style
          <select
            name="mealStyle"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          >
            <option value="standard">Thali with extras</option>
            <option value="custom">
              Custom portions · {currency(menu.customizeBase)} base
            </option>
          </select>
        </label>
      )}
      <p>
        {style === "custom"
          ? "Select a roti or rice option and a dal or vegetable. Each option quantity applies per tiffin."
          : "Choose extras for each tiffin. The selected thali includes its listed portions."}
      </p>
      <label>
        Spice preference
        <select
          name="spice"
          defaultValue={previous?.spice || preference?.spice || spices[0]}
        >
          {spices.map((spice) => (
            <option key={spice}>{spice}</option>
          ))}
        </select>
      </label>
      <div className="advanced-grid">
        {options.map((option) => (
          <label key={option.id}>
            {option.name} · {currency(option.price)}
            <select
              name={"option:" + option.id}
              value={Math.min(amounts[option.id] || 0, option.maximum)}
              onChange={(e) => {
                const next = { ...amounts, [option.id]: +e.target.value };
                if (option.group === "Vegetable")
                  for (const other of options)
                    if (other.group === "Vegetable" && other.id !== option.id)
                      next[other.id] = 0;
                setAmounts(next);
              }}
            >
              {Array.from({ length: option.maximum + 1 }, (_, n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <small>
        Food per tiffin ·{" "}
        {currency(
          (style === "custom" ? menu.customizeBase : price(menu)) + extras,
        )}
      </small>
    </details>
  );
}
export function MealChange({
  record,
  module,
  api,
  today,
  busy,
  settings,
  zones,
  open,
}) {
  const subscription = module === "Subscriptions";
  const zone = zones.find((z) => z.id === record.zone);
  const dateOptions = [];
  if (subscription)
    for (
      let day = record.start > today ? record.start : today;
      day <= record.lastService;
      day = add(day, 1)
    ) {
      for (const meal of scheduledMeals(record, day))
        if (
          slotTime(day, record[meal]) >
          Date.now() + settings.cancelHours * 3600000
        )
          dateOptions.push({ day, meal });
    }
  if (subscription && !dateOptions.length)
    return <p>No scheduled meals are open for changes.</p>;
  if (!zone) return <p>This address is outside the current delivery area.</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.target));
        const [from, meal] = (fields.selected || "").split("|");
        const skip = e.nativeEvent.submitter?.value === "skip";
        if (
          await api(
            {
              op: "changeMeal",
              module,
              id: record.id,
              from,
              meal,
              slot: fields.slot,
              to: skip ? "" : fields.to,
            },
            "Meal schedule updated",
          )
        )
          open(null);
      }}
    >
      <h3>{subscription ? "Skip or move a meal" : "Change delivery date"}</h3>
      <p>
        Changes close {settings.cancelHours} hours before delivery. Skipped plan
        meals carry forward to the first available date after the plan’s last
        meal.
      </p>
      {subscription && (
        <label>
          Scheduled meal
          <select name="selected">
            {dateOptions.map(({ day, meal }) => (
              <option key={day + meal} value={day + "|" + meal}>
                {prettyDate(day)} · {meal}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        New delivery date
        <input name="to" type="date" min={today} required />
      </label>
      {!subscription && (
        <label>
          Time slot
          <select name="slot">
            {zone[record.meal.toLowerCase()].split(",").map((slot) => (
              <option key={slot}>{slot.trim()}</option>
            ))}
          </select>
        </label>
      )}
      <div className="buttons">
        <button disabled={busy}>Save new date</button>
        {subscription && (
          <button
            disabled={busy}
            className="secondary"
            value="skip"
            formNoValidate
          >
            Skip and carry forward
          </button>
        )}
      </div>
    </form>
  );
}
export function PreferencesPanel({ d, api, busy }) {
  const preferences = d.Preferences?.[0];
  return (
    <div className="panel">
      <h3>Meal preferences</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.target));
          api({ op: "preferences", ...values }, "Preferences saved");
        }}
      >
        <label>
          Spice preference
          <select defaultValue={preferences?.spice || spices[0]} name="spice">
            {spices.map((spice) => (
              <option key={spice}>{spice}</option>
            ))}
          </select>
        </label>
        <label>
          Birthday (MM-DD)
          <input
            name="birthday"
            pattern="[0-9]{2}-[0-9]{2}"
            placeholder="08-23"
            readOnly={!!preferences?.birthday}
            defaultValue={preferences?.birthday}
          />
        </label>
        <label>
          Meal preferences or notes
          <textarea
            name="notes"
            maxLength={300}
            defaultValue={preferences?.notes}
          />
        </label>
        <button disabled={busy}>Save preferences</button>
      </form>
    </div>
  );
}
export function RewardSummary({ d, u, api, busy, today }) {
  return (
    <div className="panel">
      <h3>{d.rewardBalance || 0} reward points</h3>
      <p>
        Referral code <b>{u.id.slice(0, 8).toUpperCase()}</b>
      </p>
      {d.rewardOffers?.couponPoints > 0 && d.rewardOffers.couponValue > 0 && (
        <button
          disabled={busy || d.rewardBalance < d.rewardOffers.couponPoints}
          onClick={() => api({ op: "redeem" }, "Reward coupon created")}
        >
          Exchange {d.rewardOffers.couponPoints} points for{" "}
          {currency(d.rewardOffers.couponValue)}
        </button>
      )}
      {d.rewardOffers?.birthdayPoints > 0 &&
        d.Preferences?.[0]?.birthday === today.slice(5) && (
          <button
            disabled={busy}
            onClick={() => api({ op: "birthday" }, "Birthday reward checked")}
          >
            Claim birthday reward
          </button>
        )}
      {d.myCoupons?.map((c) => (
        <p key={c.id}>
          <b>{c.code}</b> · {currency(c.discount)} · Expires{" "}
          {prettyDate(c.expires)}
        </p>
      ))}
    </div>
  );
}
export function ExperienceForm({ module, api, open, busy, today }) {
  const household = module === "Households";
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await api(
            {
              op: household ? "household" : "corporate",
              ...Object.fromEntries(new FormData(e.target)),
            },
            "Saved",
          )
        )
          open(null);
      }}
    >
      <h3>{household ? "Add family member" : "Request corporate meals"}</h3>
      {household ? (
        <label>
          Member name
          <input name="name" required maxLength={80} />
        </label>
      ) : (
        <>
          <label>
            Company name
            <input name="company" required maxLength={100} />
          </label>
          <label>
            Tiffins
            <input name="quantity" type="number" min="1" max="100" required />
          </label>
          <label>
            Service date
            <input type="date" name="date" min={add(today, 1)} required />
          </label>
          <label>
            Service
            <select name="meal">
              <option>Lunch</option>
              <option>Dinner</option>
            </select>
          </label>
          <label>
            Delivery requirements
            <textarea name="details" maxLength={600} />
          </label>
        </>
      )}
      <button disabled={busy}>
        {household ? "Add member" : "Send request"}
      </button>
    </form>
  );
}
function Table({ columns, rows }) {
  return (
    <div className="report-scroll">
      <table className="report-table">
        <thead>
          <tr>
            {columns.map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, values }) => (
            <tr key={id}>
              {values.map((value, i) => (
                <td key={columns[i]}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function KitchenReport({ rows, d }) {
  const groceries = ingredientsReport(
    rows,
    d.stockInputs || [],
    d.purchaseInputs || [],
  );
  const profile = d.costProfile;
  const slot = [...rows]
    .filter((o) => o.slot)
    .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  const count = (meal) =>
    rows
      .filter((o) => o.meal === meal)
      .reduce((n, o) => n + (o.quantity || 1), 0);
  return (
    <section className="panel">
      <h3>Production and groceries</h3>
      <p>
        {["Lunch", "Dinner"]
          .map(
            (meal) =>
              meal +
              " " +
              count(meal) +
              (profile ? " / " + profile[meal.toLowerCase() + "Capacity"] : ""),
          )
          .join(" · ")}
      </p>
      {profile &&
        ["Lunch", "Dinner"].some(
          (meal) => count(meal) > profile[meal.toLowerCase() + "Capacity"],
        ) && <p className="alert">Meal count exceeds configured capacity.</p>}
      <Table
        columns={[
          "Ingredient",
          "Required (g)",
          "Stock (g)",
          "Buy (g)",
          "Cost per kg",
          "Est. cost",
        ]}
        rows={groceries.map((g) => ({
          id: g.name,
          values: [
            g.name,
            g.grams,
            g.available ?? "Unknown",
            g.shortfall ?? "Unknown",
            currency(g.unitCost === null ? null : g.unitCost * 1000),
            currency(g.cost),
          ],
        }))}
      />
      <p>
        Estimated food cost{" "}
        {groceries.length && groceries.every((g) => g.cost !== null)
          ? currency(sum(groceries, "cost"))
          : "unavailable until recipe ingredients have priced stock purchases"}
        .
      </p>
      {profile && slot.length > 0 && (
        <details>
          <summary>Preparation schedule</summary>
          <Table
            columns={["Meal", "Service", "Start by", "Tiffins"]}
            rows={slot.map((o) => ({
              id: o.id,
              values: [
                o.item,
                o.date + " " + o.slot,
                new Date(
                  slotTime(o.date, o.slot) - profile.prepMinutes * 60000,
                ).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
                o.quantity || 1,
              ],
            }))}
          />
        </details>
      )}
    </section>
  );
}
export function CostReport({ rows }) {
  const [group, setGroup] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = rows.filter((row) =>
    [row.item, row.plan, row.date].some((value) =>
      String(value).toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const groups = Object.groupBy(filtered, (o) => o.plan);
  const totals = (items, field) =>
    items.some((o) => o[field] === null) ? null : sum(items, field);
  return (
    <section className="panel">
      <h3>Meal profitability</h3>
      <div className="row bar">
        <input
          type="search"
          aria-label="Search profitability"
          placeholder="Search meal, plan or date"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button onClick={() => setGroup(!group)}>
          {group ? "Show individual orders" : "Group by plan"}
        </button>
      </div>
      <Table
        columns={[
          "Meal or plan",
          "Tiffins",
          "Received allocation",
          "Food estimate",
          "Total estimate",
          "Actual cost",
          "Contribution",
        ]}
        rows={
          group
            ? Object.entries(groups).map(([plan, items]) => ({
                id: plan,
                values: [
                  plan,
                  sum(items, "quantity"),
                  currency(sum(items, "revenue")),
                  currency(totals(items, "food")),
                  currency(totals(items, "estimated")),
                  currency(totals(items, "actual")),
                  currency(totals(items, "contribution")),
                ],
              }))
            : filtered.map((o) => ({
                id: o.id,
                values: [
                  o.item,
                  o.quantity,
                  currency(o.revenue),
                  currency(o.food),
                  currency(o.estimated),
                  currency(o.actual),
                  currency(o.contribution),
                ],
              }))
        }
      />
      <p>
        Contribution uses recorded actual cost when available. Finance totals
        show operating profit separately.
      </p>
    </section>
  );
}
export function DeliveryReport({ rows }) {
  const open = rows
    .filter((o) => o.driver && ["Ready", "Out for Delivery"].includes(o.status))
    .sort(
      (a, b) =>
        (a.slot || "").localeCompare(b.slot || "") ||
        (a.pin || "").localeCompare(b.pin || ""),
    );
  const routes = Object.groupBy(open, (row) => row.driver);
  const delivered = rows.filter((row) => row.status === "Delivered");
  const attempts = rows.reduce(
    (count, row) =>
      count +
      (row.history || []).filter((h) => h.state === "Delivery failed").length,
    0,
  );
  const timed = delivered.filter(
    (row) => row.history?.some((h) => h.state === "Delivered") && row.slot,
  );
  const bySlot = timed.filter(
    (row) =>
      Date.parse(row.history.findLast((h) => h.state === "Delivered").at) <=
      slotTime(row.date, row.slot),
  ).length;

  return (
    <section className="panel">
      <h3>Routes and delivery performance</h3>
      <p>
        {delivered.length} delivered · {attempts} failed attempts · {bySlot}/
        {timed.length} delivered by the selected time
      </p>
      {Object.entries(routes).map(([driver, items]) => (
        <details key={driver}>
          <summary>
            {items.length} stops · {items[0].driverName || "Assigned driver"}
          </summary>
          <ol>
            {items.map((o) => (
              <li key={o.id}>
                {o.slot} · {o.address}
              </li>
            ))}
          </ol>
          {items.length > 1 && (
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.google.com/maps/dir/?" +
                new URLSearchParams({
                  api: "1",
                  destination: items[Math.min(8, items.length) - 1].address,
                  waypoints: items
                    .slice(0, Math.min(8, items.length) - 1)
                    .map((o) => o.address)
                    .join("|"),
                })
              }
            >
              Open first {Math.min(8, items.length)} stops in Maps
            </a>
          )}
        </details>
      ))}
    </section>
  );
}
export function CashReport({ d, api, busy }) {
  const pending =
    d.cashReceipts?.filter(
      (receipt) => !d.CashChecks?.some((check) => check.receipt === receipt.id),
    ) || [];
  return (
    <section className="panel">
      <h3>Cash to reconcile</h3>
      <p>
        {currency(sum(pending, "amount"))} across {pending.length} receipts
      </p>
      {pending.map((receipt) => (
        <form
          key={receipt.id}
          onSubmit={(e) => {
            e.preventDefault();
            api(
              {
                op: "cashCheck",
                module: "CashChecks",
                id: receipt.id,
                ...Object.fromEntries(new FormData(e.target)),
              },
              "Cash reconciled",
            );
          }}
        >
          <p>
            {currency(receipt.amount)} · #{receipt.bill.slice(0, 8)} ·{" "}
            {receipt.collector?.slice(0, 8) || "Legacy receipt"}
          </p>
          <div className="pair">
            <label>
              Counted cash
              <input name="counted" type="number" min="0" step=".01" required />
            </label>
            <label>
              Reference or difference reason
              <input name="reason" required />
            </label>
          </div>
          <button disabled={busy}>Reconcile receipt</button>
        </form>
      ))}
    </section>
  );
}
