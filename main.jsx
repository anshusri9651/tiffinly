import {
  WeeklyCalendar,
  MealBuilder,
  MealChange,
  PreferencesPanel,
  RewardSummary,
  ExperienceForm,
  KitchenReport,
  CostReport,
  DeliveryReport,
  CashReport,
} from "./Experience.jsx";
import { advancedSchema, scheduledMeals, slotTime } from "./advanced.js";
import {
  KitchenHero,
  Story,
  Features,
  Tiffin,
  useStorefrontMotion,
  Floral,
  FamilyTable,
} from "./Brand.jsx";
import Journey from "./Journey.jsx";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  MapPin,
  UserRound,
  ShoppingBag,
  Sun,
  Moon,
  CalendarDays,
  Menu,
  X,
  ChevronDown,
  Phone,
  MessageCircle,
  Sprout,
  Plus,
  LogOut,
} from "lucide-react";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-600-italic.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/tiro-devanagari-hindi/devanagari-400.css";
import "./style.css";
import {
  schema,
  actions,
  modules,
  ist,
  add,
  available,
  price,
  sum,
  types,
} from "./shared";
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const label = (k) =>
  k
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .replace(/^./, (x) => x.toUpperCase());
const short = (id) => id?.slice(0, 8).toUpperCase();
const date = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function Logo() {
  return (
    <a href="/" className="logo">
      <svg
        width="43"
        height="48"
        viewBox="0 0 46 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinecap="round"
      >
        <path d="M17 14v-3q0-3 3-3h6q3 0 3 3v3M7 20v17q0 5 6 5h20q6 0 6-5V20M7 27h32M7 35h32" />
        <rect x="4" y="14" width="38" height="6" rx="3" />
        <path stroke="#ec672a" d="M20 23.5h6m-6 8h6m-6 7h6" />
      </svg>
      Tiffinly<span>.</span>
    </a>
  );
}
const links = {
  "/": "Home",
  "/menu": "Our Menu",
  "/plans": "Tiffin Plans",
  "/about": "About Us",
  "/contact": "Contact",
};
const content = {
  "/about": [
    "About us",
    "Tiffinly brings the comfort of a vegetarian home-style meal to busy days in Lucknow. Pick a single lunch, arrange dinner for the week, or plan both around your routine. See the ingredients in each meal description and contact the kitchen about allergies before ordering.",
  ],
  "/contact": [
    "Contact us",
    "Sign in and open Support in your account for order questions, feedback or complaints. Include your order number for a faster response.",
  ],
  "/privacy": [
    "Privacy policy",
    "We store your mobile number, delivery addresses, order and payment records, support requests and account activity to provide delivery and manage the business. Assigned staff see delivery information. Verification and online payment providers process relevant details when enabled. Ask Support for access or corrections. Use fictional details during testing.",
  ],
  "/terms": [
    "Terms and conditions",
    "Orders depend on kitchen availability and delivery coverage. Prices are in INR. Subscriptions cover the selected number of service days. Pauses apply to future days. Contact Support for payment disputes. This test service does not fulfil real deliveries.",
  ],
};
const demo = import.meta.env.MODE === "demo";
async function request(payload) {
  if (import.meta.env.MODE === "demo")
    return (await import("./demo.js")).request(payload);
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "The sign-in service is missing. Deploy the full project with Netlify Functions, or upload the separate netlify-drop demo folder.",
    );
  return r.json();
}
const path = location.pathname.replace(/\/$/, "") || "/";
const initial = {
  data: { Menu: [], Settings: [{}], Zones: [] },
  today: ist(),
  rights: {},
};
function App() {
  const [s, set] = state(initial),
    [modal, show] = state(null),
    [error, fail] = state(""),
    [busy, wait] = state(false),
    [signingOut, leaving] = state(false),
    [nav, toggle] = state(false),
    [selected, select] = state(null),
    [meal, choose] = state("Lunch"),
    [day, setDay] = state(ist()),
    [duration, setDuration] = state(1),
    [notice, tell] = state("");
  const { data: d, user: u, today } = s,
    customer = u?.role === "Customer",
    settings = d.Settings[0],
    menu = d.Menu.filter(
      (x) => x.diet === "Veg" && !x.archived && !x.retired,
    ).sort((a, b) => price(a) - price(b)),
    zones = d.Zones.filter((x) => !x.archived),
    weekly = path === "/weekly-menu";
  useStorefrontMotion(path, menu.length, day, meal);
  function open(v) {
    fail("");
    show(v);
    toggle(false);
  }
  async function api(payload, msg) {
    const logout = ["logout", "logoutAll"].includes(payload.op);
    if (logout) leaving(true);
    wait(true);
    fail("");
    try {
      const result = await request(payload);
      if (result.error) throw Error(result.error);
      if (
        result.data &&
        !result.user &&
        u &&
        payload.op === "read" &&
        path === "/account"
      )
        open("login");
      if (result.data) set(result);
      if (msg) {
        tell(msg);
        setTimeout(() => tell(""), 4000);
      }
      return result;
    } catch (e) {
      fail(e.message);
      return null;
    } finally {
      if (logout) leaving(false);
      wait(false);
    }
  }
  effect(() => {
    api({ op: "read" }).then((r) => {
      if (!r) return;
      if (path === "/login" || (path === "/account" && !r.user))
        open(r.user ? null : "login");
      if (path === "/" && r.user?.role === "Customer") {
        const draft = JSON.parse(
          sessionStorage.getItem("checkoutDraft") || "null",
        );
        sessionStorage.removeItem("checkoutDraft");
        if (
          draft &&
          draft.customer === r.user.id &&
          Date.now() - draft.at < 60000
        ) {
          const item = r.data.Menu.find(
            (x) => x.id === draft.item && !x.archived,
          );
          if (!draft.item || item) {
            choose(draft.meal);
            setDay(draft.day);
            buy(item, draft.duration, r.user);
          } else fail("Your chosen meal is no longer available.");
        }
      }
      if (path === "/order") buy(null, 1, r.user);
    });
    if (path !== "/")
      document.title =
        (links[path] ||
          content[path]?.[0] ||
          label(path.slice(1).replaceAll("-", " "))) + " | Tiffinly Lucknow";
    const refresh = () => {
      if (!document.hidden && location.pathname !== "/account")
        api({ op: "read" });
    };
    document.addEventListener("visibilitychange", refresh);
    let timer = setInterval(refresh, 120000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  effect(() => {
    if (!modal) return;
    const close = (e) => {
      if (e.key === "Escape" && !busy) open(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [modal, busy]);
  function buy(item, n = 1, person = u, previous = null, calendar = null) {
    if (signingOut) return;
    if (calendar) {
      choose(calendar.meal);
      setDay(calendar.day);
    }
    if (previous) {
      choose(
        previous.meal ||
          (previous.meals.length === 2 ? "Both" : previous.meals[0]),
      );
      setDay(
        previous.end && previous.end >= today ? add(previous.end, 1) : today,
      );
    }
    select(
      previous || calendar
        ? { ...item, previous, corporate: calendar?.corporate }
        : item,
    );
    setDuration(n);
    open(person && person.role !== "Customer" ? "staff" : "order");
  }
  const cheapest = menu.length ? Math.min(...menu.map(price)) : null;
  const recurring = menu.filter((m) => m.day === "Every day" && !m.date);
  const planPrice = recurring.length ? Math.min(...recurring.map(price)) : null;
  const shared = {
    s,
    d,
    u,
    api,
    open,
    buy,
    meal,
    day,
    choose,
    setDay,
    busy,
    settings,
    menu,
    zones,
    today,
  };
  return (
    <>
      {signingOut && (
        <div className="scrim" role="status">
          <div className="summary-box">Signing out…</div>
        </div>
      )}
      {demo && (
        <div className="demo-note">
          Browser demo · Use one tab and fictional details only ·{" "}
          {s === initial
            ? "Loading local database…"
            : "Data stays on this device"}
        </div>
      )}
      <header>
        <div className="wrap row">
          <Logo />
          <nav className={nav ? "visible" : ""}>
            {Object.entries(links).map(([url, title]) => (
              <a key={url} className={url === path ? "active" : ""} href={url}>
                {title}
              </a>
            ))}
          </nav>
          <div className="row tools">
            {customer ? (
              <CustomerMenu
                name={u.name}
                api={api}
                busy={busy}
                closeNav={() => toggle(false)}
              />
            ) : (
              <button
                disabled={s === initial && busy}
                className="plain"
                onClick={() =>
                  u ? location.assign("/account") : open("login")
                }
              >
                <UserRound size={20} />
                {u ? "Account" : "Login"}
              </button>
            )}
            <button
              disabled={s === initial && busy}
              className="cta"
              aria-label="Order Now"
              onClick={() => buy(null)}
            >
              <ShoppingBag size={18} />
              Order Now
            </button>
            <button
              className="plain hamburger"
              aria-label="Menu"
              onClick={() => toggle(!nav)}
            >
              {nav ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {!modal && error && <div className="alert">{error}</div>}
      {notice && <div className="toast">{notice}</div>}
      {path === "/" && (
        <section className="hero">
          <div className="wrap heroInner">
            <div className="intro">
              <div className="promise">
                <button className="location" onClick={() => open("zones")}>
                  <MapPin size={16} />
                  Lucknow, UP
                  <ChevronDown size={15} />
                </button>
                <span>
                  <Sprout size={17} />
                  100% vegetarian
                </span>
              </div>
              <h1>
                Nawabi Andaaz,
                <br />
                <em>Ghar Ka Swaad.</em>
              </h1>
              <Floral className="hero-floral" />
              <p className="hero-subtitle">
                Har niwale mein ghar ki mohabbat, har dabbe mein Lucknow ki
                tehzeeb.
              </p>
              <p className="hindi-line" lang="hi">
                नवाबी अंदाज़, घर का स्वाद।
              </p>
              <div className="buttons">
                <a className="cta" href="#menu">
                  Explore Our Menu <ArrowRight size={19} />
                </a>
                <a className="story-link" href="#story">
                  Discover Our Story <ArrowRight size={17} />
                </a>
              </div>
              {cheapest !== null && (
                <small className="hero-price">
                  Vegetarian thalis from <b>{money(cheapest)}</b>
                </small>
              )}
            </div>
            <div className="hero-art">
              <KitchenHero />
            </div>
          </div>
        </section>
      )}
      {weekly && (
        <WeeklyCalendar
          menu={menu}
          today={today}
          holidays={d.Holidays || []}
          onOrder={(item, day, meal) => buy(item, 1, u, null, { day, meal })}
        />
      )}
      {["/", "/menu", "/daily-menu", "/order"].includes(path) && (
        <section id="menu" className="wrap section">
          <div className="row heading">
            <div>
              <small className="eyebrow">
                {weekly
                  ? "Weekly menu"
                  : day === today
                    ? "Today’s menu"
                    : date(day)}
              </small>
              <h2>Aaj Dastarkhwan Par Kya Hai?</h2>
            </div>
            <span className="menu-tiffin">
              <Tiffin opens />
            </span>
            <div className="tabs">
              {types.slice(0, 2).map((t, i) => (
                <button
                  key={t}
                  className={meal === t ? "on" : ""}
                  aria-pressed={meal === t}
                  onClick={() => choose(t)}
                >
                  {i ? <Moon /> : <Sun />}
                  {t}
                </button>
              ))}
            </div>
          </div>
          {path !== "/" && (
            <div className="buttons days">
              {Array.from({ length: 7 }, (_, i) => add(today, i)).map((v) => (
                <button
                  key={v}
                  className={v === day ? "on" : ""}
                  onClick={() => setDay(v)}
                >
                  {date(v)}
                </button>
              ))}
            </div>
          )}
          <div className="cards">
            {menu
              .filter(
                (m) =>
                  available(m, day, meal) &&
                  !d.Holidays?.some((h) => h.date === day && !h.archived),
              )
              .map((m, index) => (
                <article key={m.id}>
                  <button className="photo" onClick={() => buy(m)}>
                    <img
                      loading={index < 3 ? "eager" : "lazy"}
                      src={m.photo || "/thali.jpg"}
                      alt={m.name}
                    />
                    <span className="veg" aria-label="Vegetarian">
                      ●
                    </span>
                  </button>
                  <div className="pad">
                    <div className="row">
                      <h3>{m.name}</h3>
                      <b>{money(price(m))}</b>
                    </div>
                    <p>{m.contents}</p>
                    {m.day === "Every day" && !m.date && (
                      <small className="card-note">
                        Available on meal plans
                      </small>
                    )}
                    {m.special && (
                      <p>
                        <b>{m.special}</b>
                      </p>
                    )}
                    {customer && (
                      <button
                        className="secondary favorite-button"
                        aria-pressed={
                          !!d.Favorites?.some((f) => f.menu === m.id)
                        }
                        onClick={() =>
                          api(
                            { op: "favorite", menu: m.id },
                            "Favorites updated",
                          )
                        }
                      >
                        {d.Favorites?.some((f) => f.menu === m.id)
                          ? "Remove favorite"
                          : "Save favorite"}
                      </button>
                    )}
                    <button onClick={() => buy(m)}>
                      Order tiffin <Plus size={17} />
                    </button>
                  </div>
                </article>
              ))}
          </div>
          {s !== initial && (
            <p className="empty">No tiffins available for this service.</p>
          )}
          <a className="more" href={weekly ? "/plans" : "/weekly-menu"}>
            {weekly ? "Explore plans" : "View weekly menu"}{" "}
            <ArrowRight size={17} />
          </a>
        </section>
      )}
      {["/", "/plans", "/pricing", "/monthly-subscription"].includes(path) && (
        <section className="tint plan-section">
          <div className="wrap section">
            <small className="eyebrow">Tiffin plans</small>
            <h2>
              Roz ki fikr chhodo,
              <br /> khane ki zimmedari humari.
            </h2>
            <div className="cards">
              {[7, 15, 30].map((n, i) => (
                <article className="pad" key={n}>
                  <Tiffin />
                  <h3>{["Weekly", "15-day", "Monthly"][i]}</h3>
                  <p>{n} service days · Lunch, dinner or both</p>
                  <p className="plan-price">
                    {planPrice
                      ? "From " + money(n * planPrice)
                      : s === initial
                        ? "Loading…"
                        : "Currently unavailable"}
                  </p>
                  <button disabled={!planPrice} onClick={() => buy(null, n)}>
                    Choose {n} days <ArrowRight />
                  </button>
                </article>
              ))}
            </div>
            <button
              className="more"
              disabled={!planPrice}
              onClick={() => buy(null, 5)}
            >
              Build a custom plan
            </button>
          </div>
        </section>
      )}
      {["/", "/about"].includes(path) && (
        <>
          <Story standalone={path === "/about"} />
          <Features />
          <FamilyTable />
        </>
      )}
      {["/", "/about", "/plans"].includes(path) && <Journey />}
      {["/", "/about", "/menu"].includes(path) &&
        d.KitchenDiary?.some(
          (entry) =>
            entry.visibility === "Published" &&
            !entry.archived &&
            entry.date <= today,
        ) && (
          <section className="wrap section">
            <h2>From the kitchen diary</h2>
            <div className="cards">
              {d.KitchenDiary.filter(
                (entry) =>
                  entry.visibility === "Published" &&
                  !entry.archived &&
                  entry.date <= today,
              )
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 6)
                .map((entry) => (
                  <article key={entry.id} className="pad">
                    <small>
                      {entry.type} · {entry.date}
                    </small>
                    <h3>{entry.title}</h3>
                    <p>{entry.details}</p>
                  </article>
                ))}
            </div>
          </section>
        )}
      {path === "/" && (
        <section className="wrap feedback-invite">
          <div>
            <h2>How was your tiffin?</h2>
            <p>Share what you enjoyed or tell us what we could do better.</p>
          </div>
          <a className="cta secondary" href="/account?tab=Support">
            Share feedback <ArrowRight size={17} />
          </a>
        </section>
      )}
      {content[path] && path !== "/about" && (
        <section className="wrap section reading">
          <h2>{content[path][0]}</h2>
          <p>{content[path][1]}</p>
          {path === "/terms" && (
            <p>
              Cancel eligible orders at least {settings.cancelHours} hours
              before the first delivery.
            </p>
          )}
          <Contact phone={settings.phone} />
          <a className="cta" href="/account">
            My account
          </a>
        </section>
      )}
      {["/login", "/account"].includes(path) && (
        <section className="wrap section account-shell">
          {u ? (
            <Dashboard {...shared} />
          ) : (
            <button onClick={() => open("login")}>Login or register</button>
          )}
        </section>
      )}
      <footer>
        <div className="wrap">
          <div className="footer-brand">
            <Logo />
            <p>Nawabi Andaaz, Ghar Ka Swaad.</p>
            <Tiffin />
          </div>
          <div className="buttons">
            {Object.entries({
              ...links,
              "/daily-menu": "Daily Menu",
              "/weekly-menu": "Weekly Menu",
              "/pricing": "Pricing",
              "/monthly-subscription": "Monthly Subscription",
              "/contact": "Contact",
              "/privacy": "Privacy",
              "/terms": "Terms",
            }).map(([url, title]) => (
              <a key={url} href={url}>
                {title}
              </a>
            ))}
          </div>
          <div className="footer-bottom">
            <div>
              <b>Delivery areas · Lucknow</b>
              <p>
                {zones
                  .filter((z) => z.name !== "Test zone")
                  .map((z) => z.name)
                  .join(" · ") || "Check coverage before ordering."}
              </p>
              <button
                className="plain footer-coverage"
                onClick={() => open("zones")}
              >
                Check delivery areas <MapPin size={15} />
              </button>
            </div>
            <Contact phone={settings.phone} />
          </div>
          {s.test && (
            <small>Private test service · Use fictional details only</small>
          )}
        </div>
      </footer>
      {settings.phone && (
        <a
          className="whatsapp"
          aria-label="WhatsApp"
          href={"https://wa.me/91" + settings.phone}
        >
          <MessageCircle />
        </a>
      )}
      {modal && (
        <div
          className="scrim"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open(null);
          }}
        >
          <section className="dialog" role="dialog" aria-modal="true">
            <button
              className="close plain"
              aria-label="Close"
              onClick={() => open(null)}
            >
              <X />
            </button>
            {(modal === "login" || (modal === "order" && !u)) && (
              <Login
                {...shared}
                draft={
                  modal === "order"
                    ? { item: selected?.id, duration, meal, day }
                    : null
                }
                clearError={() => fail("")}
              />
            )}
            {modal === "staff" && (
              <p>Sign out and use a customer number to place an order.</p>
            )}
            {modal === "zones" && (
              <>
                <h3>Delivery areas</h3>
                {zones.map((z) => (
                  <p key={z.id}>
                    {z.name} · {z.pincodes} · {money(z.charge)}
                  </p>
                ))}
                {!zones.length && <p>Coverage has not been confirmed yet.</p>}
              </>
            )}
            {modal === "order" && customer && (
              <Checkout {...shared} selected={selected} duration={duration} />
            )}
            {modal?.addressRecord && (
              <AddressForm {...shared} record={modal.addressRecord} />
            )}
            {modal?.changeRecord && (
              <MealChange
                {...shared}
                record={modal.changeRecord}
                module={modal.changeModule}
              />
            )}
            {modal?.experience && (
              <ExperienceForm {...shared} module={modal.experience} />
            )}
            {modal?.module && <Editor {...shared} {...modal} />}
            {error && <div className="alert">{error}</div>}
          </section>
        </div>
      )}
    </>
  );
}
function Contact({ phone }) {
  return phone ? (
    <p className="buttons">
      <a href={"tel:+91" + phone}>
        <Phone /> +91 {phone}
      </a>
      <a href={"https://wa.me/91" + phone}>
        <MessageCircle /> WhatsApp
      </a>
    </p>
  ) : null;
}
function CustomerMenu({ name, api, busy, closeNav }) {
  const [expanded, expand] = state(false);
  const root = React.useRef(null),
    trigger = React.useRef(null);
  effect(() => {
    if (!expanded) return;
    function outside(e) {
      if (!root.current?.contains(e.target)) expand(false);
    }
    function escape(e) {
      if (e.key === "Escape") {
        expand(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  return (
    <div className="customer-menu" ref={root}>
      <button
        className="customer-trigger"
        ref={trigger}
        aria-expanded={expanded}
        aria-controls="customer-links"
        onClick={() => {
          closeNav();
          expand(!expanded);
        }}
      >
        <UserRound size={18} />
        <span title={name}>{name}</span>
        <ChevronDown size={15} />
      </button>
      <div id="customer-links" hidden={!expanded}>
        <a href="/account?tab=Profile">
          <UserRound size={17} />
          My Profile
        </a>
        <a href="/account?tab=Orders">
          <ShoppingBag size={17} />
          My Orders
        </a>
        <a href="/account?tab=Subscriptions">
          <CalendarDays size={17} />
          My Subscriptions
        </a>
        <button
          disabled={busy}
          onClick={async () => {
            if ((await api({ op: "logout" })) && path !== "/")
              location.replace("/");
          }}
        >
          <LogOut size={17} />
          Logout
        </button>
      </div>
    </div>
  );
}
function Login({ api, busy, s, clearError, draft }) {
  const [cooldown, tick] = state(0);
  effect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => tick(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function sendCode() {
    const reply = await api({ op: "send", phone });
    if (reply) {
      send(reply);
      tick(30);
    }
  }
  const [sent, send] = state(false);
  const [phone, setPhone] = state("");
  const mobile = React.useRef(null);
  function changePhone(value) {
    setPhone(value);
    send(false);
    clearError();
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!sent) return sendCode();
        let r = await api({
          ...Object.fromEntries(new FormData(e.target)),
          op: "login",
        });
        if (!r) return;
        if (draft && r.user.role === "Customer")
          sessionStorage.setItem(
            "checkoutDraft",
            JSON.stringify({ ...draft, customer: r.user.id, at: Date.now() }),
          );
        location.replace(r.user.role === "Customer" ? "/" : "/account");
      }}
    >
      <h3>
        {!sent
          ? "Login or register"
          : sent.needsName
            ? "Create your account"
            : "Sign in"}
      </h3>
      {demo && (
        <div className="summary-box">
          <b>Try a demo account</b>
          <small>Customer · 9111111111 · code 123456</small>
          <small>Owner · 9000000000 · code 654321</small>
          <small>Use pincode 000000 for test orders.</small>
        </div>
      )}
      <div className="mobile-field">
        <label htmlFor="login-mobile">Mobile number (+91)</label>
        <input
          id="login-mobile"
          ref={mobile}
          name="phone"
          autoComplete="off"
          value={phone}
          onChange={(e) => changePhone(e.target.value)}
          readOnly={busy}
          type="tel"
          required
          pattern="[6-9][0-9]{9}"
        />
        {phone && (
          <button
            type="button"
            className="plain clear-number"
            aria-label="Clear mobile number"
            disabled={busy}
            onClick={() => {
              changePhone("");
              mobile.current.focus();
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      {sent && (
        <>
          {sent.needsName && (
            <label>
              Your name
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                pattern=".*\S.*"
                title="Enter your name"
              />
            </label>
          )}
          <label>
            {s.test ? "Private test code" : "SMS verification code"}
            <input
              key={sent.needsName ? "new" : "known"}
              name="code"
              required
              autoComplete="one-time-code"
            />
          </label>
        </>
      )}
      <button disabled={busy}>
        {sent
          ? sent.needsName
            ? "Register"
            : "Sign in"
          : s.test
            ? "Continue"
            : "Send OTP"}
      </button>
      {sent && !s.test && (
        <button
          type="button"
          className="secondary"
          disabled={busy || cooldown > 0}
          onClick={sendCode}
        >
          {cooldown ? "Resend in " + cooldown + "s" : "Resend OTP"}
        </button>
      )}
    </form>
  );
}
async function pay(api, module, id) {
  let r = await api({ op: "pay", module, id });
  if (!r) return;
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () =>
    new window.Razorpay({
      ...r.checkout,
      name: "Tiffinly",
      handler: async (x) => {
        if (
          await api(
            {
              op: "verify",
              module,
              id,
              payment: x.razorpay_payment_id,
              signature: x.razorpay_signature,
            },
            "Payment verified",
          )
        )
          location.assign("/account");
      },
    }).open();
  script.onerror = () =>
    alert("Checkout unavailable. Retry from your account.");
  document.body.append(script);
}
function Checkout({
  menu,
  zones,
  meal,
  day,
  selected,
  duration,
  d,
  api,
  busy,
  s,
  settings,
  today,
  open,
}) {
  const [quote, preview] = state(null);
  const [requestId] = state(() => crypto.randomUUID());
  const previous = selected?.previous;
  const saved = d.Addresses.find(
    (a) => a.preferred && zones.some((z) => z.id === a.zone),
  );
  const address =
    previous?.street && zones.some((z) => z.id === previous.zone)
      ? { ...previous, address: previous.street }
      : saved;

  const [f, change] = state({
    meal,
    menu:
      selected?.id ||
      menu.find((a) => a.day === "Every day" && !a.date && a.meal === "Both")
        ?.id ||
      menu[0]?.id,
    days: duration,
    quantity: selected?.corporate?.quantity || previous?.quantity || 1,
    start:
      selected?.corporate?.date ||
      (day === today &&
      new Date(Date.now() + 19800000).getUTCHours() >=
        (meal === "Lunch" ? 12 : 19)
        ? add(day, 1)
        : day),
    zone: address?.zone || zones[0]?.id,
    pin: address?.pin || "",
    address: address?.address || "",
  });
  const update = (v) => {
    preview(null);
    change({ ...f, ...v });
  };
  let z = zones.find((x) => x.id === f.zone),
    m = menu.find((x) => x.id === f.menu),
    times = f.meal === "Both" ? types.slice(0, 2) : [f.meal];
  if (!z || !m)
    return (
      <p>No service available. Check delivery zones and menu availability.</p>
    );
  return (
    <form
      onChange={() => preview(null)}
      onSubmit={async (e) => {
        e.preventDefault();
        let body = {
          ...f,
          ...Object.fromEntries(new FormData(e.target)),
          op: "buy",
          requestId,
          corporate: selected?.corporate?.id,
          extras: Object.fromEntries(
            [...new FormData(e.target)]
              .filter(([key]) => key.startsWith("option:"))
              .map(([key, value]) => [key.slice(7), value]),
          ),
          expectedTotal: quote?.total,
        };
        if (!quote || e.nativeEvent.submitter?.value === "quote") {
          preview(await api({ ...body, op: "quote" }));
          return;
        }
        let r = await api(body);
        if (r) {
          open(null);
          if (body.method === "Online") {
            history.replaceState({}, "", "/account");
            await pay(
              api,
              f.days > 1 || times.length > 1 ? "Subscriptions" : "Orders",
              r.bill,
            );
          } else
            location.assign(
              "/account?tab=" +
                (f.days > 1 || times.length > 1 ? "Subscriptions" : "Orders") +
                "&confirmed=" +
                r.bill,
            );
        }
      }}
    >
      <h3>Order a tiffin</h3>
      <small className="veg-note">
        <Sprout size={16} /> Vegetarian menu · Some dishes contain dairy.
      </small>
      <label>
        Meal
        <select value={m.id} onChange={(e) => update({ menu: e.target.value })}>
          {menu.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {money(price(x))}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          Service
          <select
            value={f.meal}
            disabled={!!selected?.corporate}
            onChange={(e) => update({ meal: e.target.value })}
          >
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Start date
          <input
            type="date"
            min={today}
            value={f.start}
            readOnly={!!selected?.corporate}
            onChange={(e) => update({ start: e.target.value })}
            required
          />
        </label>
      </div>
      <MealBuilder
        key={m.id}
        menu={m}
        options={(d.MealOptions || []).filter((o) => !o.archived)}
        previous={previous}
        preference={d.Preferences?.[0]}
      />
      <label>
        Tiffins per delivery
        <input
          type="number"
          min="1"
          max="100"
          required
          value={f.quantity}
          readOnly={!!selected?.corporate}
          onChange={(e) => update({ quantity: e.target.value })}
        />
      </label>
      {!!d.Households?.length && (
        <label>
          For a household member
          <select name="recipient" defaultValue={previous?.recipient?.id || ""}>
            <option value="">Myself</option>
            {d.Households.map((member) => (
              <option value={member.id} key={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Service days · 1 to 90
        <input
          type="number"
          min="1"
          max="90"
          required
          value={f.days}
          readOnly={!!selected?.corporate}
          onChange={(e) => update({ days: e.target.value })}
        />
      </label>
      <div className="buttons">
        {[1, 7, 15, 30].map((n) => (
          <button
            key={n}
            type="button"
            disabled={!!selected?.corporate}
            onClick={() => update({ days: n })}
          >
            {n} day{n !== 1 ? "s" : ""}
          </button>
        ))}
      </div>
      {d.Addresses?.length > 0 && (
        <label>
          Saved addresses
          <select
            value={
              d.Addresses.find(
                (a) =>
                  a.address === f.address &&
                  a.zone === f.zone &&
                  a.pin === f.pin,
              )?.id || ""
            }
            onChange={(e) => {
              let a = d.Addresses.find((x) => x.id === e.target.value);
              update(
                a
                  ? { zone: a.zone, address: a.address, pin: a.pin }
                  : { address: "", pin: "" },
              );
            }}
          >
            <option value="">Choose address</option>
            {d.Addresses.filter((a) => zones.some((z) => z.id === a.zone)).map(
              (a) => (
                <option key={a.id} value={a.id}>
                  {a.address}
                </option>
              ),
            )}
          </select>
        </label>
      )}
      <label>
        Area
        <select
          value={z.id}
          onChange={(e) => update({ zone: e.target.value, pin: "" })}
        >
          {zones.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {money(a.charge)} / meal
            </option>
          ))}
        </select>
      </label>
      <label>
        Street and house number
        <input
          required
          value={f.address}
          onChange={(e) => update({ address: e.target.value })}
        />
      </label>
      <div className="pair">
        <label>
          Pincode
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder={z.pincodes}
            value={f.pin}
            onChange={(e) => update({ pin: e.target.value })}
          />
        </label>
        {times.map((t) => (
          <label key={t}>
            {t}
            <select name={t}>
              {z[t.toLowerCase()].split(",").map((v) => (
                <option key={v}>{v.trim()}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="pair">
        <label>
          Coupon or referral
          <input name="coupon" />
        </label>
        <label>
          Payment
          <select required name="method">
            {settings.cod === "Enabled" && (
              <option value="COD">Cash on delivery</option>
            )}
            {s.online && <option value="Online">Razorpay</option>}
          </select>
        </label>
      </div>
      <small>
        {z.name} · Pincodes {z.pincodes} · Minimum {money(z.minimum)}
      </small>
      {!quote && (
        <button value="quote" className="secondary" disabled={busy}>
          Apply code and check total
        </button>
      )}
      {quote ? (
        <div className="summary-box" aria-live="polite">
          <strong>Review your order</strong>
          <small>
            {quote.meals} meal{quote.meals === 1 ? "" : "s"} · {date(f.start)}
            {quote.end !== f.start ? " – " + date(quote.end) : ""}
          </small>
          <div className="row">
            Food <span>{money(quote.food)}</span>
          </div>
          <div className="row">
            Delivery <span>{money(quote.delivery)}</span>
          </div>
          <b>
            Total {money(quote.total)} · Saved {money(quote.discount)}
          </b>
        </div>
      ) : (
        <b>
          Before discounts ·{" "}
          {money((price(m) * f.quantity + z.charge) * times.length * f.days)}{" "}
          before extras
        </b>
      )}
      <small>
        Codes apply at confirmation. Cancel at least {settings.cancelHours}{" "}
        hours before service.
      </small>
      {quote && (
        <button disabled={busy}>
          Place order <ArrowRight />
        </button>
      )}
    </form>
  );
}
createRoot(document.getElementById("root")).render(<App />);
function Editor({ module: m, record: x = {}, d, api, busy, open, today }) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        let form = new FormData(e.target),
          data = Object.fromEntries(form);
        if (form.has("photo")) {
          let file = form.get("photo");
          if (file.size > 420000) return alert("Use a photo below 420 KB");
          data.photo = file.size
            ? await new Promise((resolve) => {
                let r = new FileReader();
                r.onload = () => resolve(r.result);
                r.readAsDataURL(file);
              })
            : x.photo;
        }
        if (m === "Permissions") data.rights = form.getAll("rights");
        if (
          await api(
            {
              op: m === "Support" ? "ticket" : "save",
              type: data.type,
              details: data.details,
              module: m,
              id: x.id,
              data,
              reason: data.reason,
            },
            "Saved",
          )
        )
          open(null);
      }}
    >
      <h3>
        {x.id ? "Edit" : "Add"} · {m}
      </h3>
      {m === "Menu" && (
        <small className="veg-note">
          <Sprout size={16} />
          Vegetarian only. Check ingredients and the photo before saving.
        </small>
      )}
      {Object.entries(schema[m]).map(([field, kind]) => {
        let options = Array.isArray(kind)
            ? kind
            : (kind === "Staff" && d.team ? d.team : d[kind])?.filter?.(
                (a) => !a.archived,
              ),
          v = x[field] ?? (kind === "date" ? today : "");
        return (
          <label key={field}>
            {label(field)}
            {kind === "rights" ? (
              <div className="buttons">
                {actions.map((a) => (
                  <span key={a}>
                    <input
                      type="checkbox"
                      name="rights"
                      defaultChecked={v.includes(a)}
                      value={a}
                    />
                    {a}
                  </span>
                ))}
              </div>
            ) : options ? (
              <select required name={field} defaultValue={v}>
                {options.map((a) => (
                  <option key={a.id || a} value={a.id || a}>
                    {a.name || a}
                  </option>
                ))}
              </select>
            ) : kind === "image" ? (
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/webp,image/png"
              />
            ) : (
              <input
                defaultValue={v}
                name={field}
                required={!kind.startsWith("optional")}
                type={
                  kind === "optionalDate"
                    ? "date"
                    : kind === "optionalNumber"
                      ? "number"
                      : kind
                }
                step="any"
                placeholder={
                  {
                    ingredients: "Rice:100, Atta:90 (grams)",
                    pincodes: "Comma-separated pincodes",
                    lunch: "12:30, 13:30",
                    dinner: "19:30",
                    cost: "Total paid now in cash",
                    phone: "10 digits",
                    date: kind === "optionalDate" ? "Date override" : "",
                  }[field]
                }
              />
            )}
          </label>
        );
      })}
      {m === "Menu" && (
        <label className="confirm-veg">
          <input
            type="checkbox"
            required
            name="confirmedVegetarian"
            value="yes"
          />
          I confirm that this dish and its photo are vegetarian and egg-free.
        </label>
      )}
      {!schema[m].reason && x.id && (
        <label>
          Reason
          <input name="reason" required />
        </label>
      )}
      <button disabled={busy}>Save</button>
    </form>
  );
}
function Overview({ s, today }) {
  const [metric, pick] = state("revenue"),
    [period, group] = state("Daily");
  const { series, ...stats } = s.stats;
  let rows = Object.entries(series),
    month = today.slice(0, 7),
    now = series[today] || {},
    monthRows = rows.filter(([d]) => d.startsWith(month)).map((a) => a[1]),
    all = Object.values(series);
  let dates = Array.from({ length: period === "Daily" ? 10 : 6 }, (_, i) =>
    period === "Daily"
      ? add(today, i - 9)
      : new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 6 + i, 1))
          .toISOString()
          .slice(0, 7),
  );
  let vals = dates.map((d) => {
    let a = rows.filter(([k]) => k.startsWith(d)).map((x) => x[1]);
    return metric === "profit"
      ? sum(a, "revenue") - sum(a, "expenses")
      : sum(a, metric);
  });
  return (
    <>
      <Metrics
        values={{
          todayRevenue: money(now.revenue || 0),
          monthRevenue: money(sum(monthRows, "revenue")),
          orders: sum(all, "orders"),
          todayOrders: now.orders || 0,
          newCustomersToday: now.customers || 0,
          ...stats,
          pending: money(stats.pending),
          expenses: money(sum(all, "expenses")),
          estimatedProfit: money(sum(all, "revenue") - sum(all, "expenses")),
        }}
      />
      <div className="panel">
        <div className="row bar">
          <select value={metric} onChange={(e) => pick(e.target.value)}>
            {[
              "revenue",
              "orders",
              "customers",
              "plans",
              "expenses",
              "profit",
            ].map((k) => (
              <option value={k} key={k}>
                {label(k)}
              </option>
            ))}
          </select>
          <select value={period} onChange={(e) => group(e.target.value)}>
            <option>Daily</option>
            <option>Monthly</option>
          </select>
        </div>
        <div className="chart">
          {dates.map((v, i) => (
            <div key={v}>
              {Number(vals[i].toFixed(2))}
              <i
                style={{
                  height:
                    2 +
                    (92 * Math.abs(vals[i])) /
                      Math.max(1, ...vals.map(Math.abs)),
                  background: vals[i] < 0 ? "#a33" : "",
                }}
              />
              {v.slice(5)}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
function Metrics({ values }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <small>{label(k)}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}
function Finance({ rows }) {
  let totals = (k) => sum(rows.filter((x) => x.category === k)),
    net = totals("Receipt") - totals("Refund"),
    expenses = sum(
      rows.filter(
        (x) => !["Transfer", "Receipt", "Refund"].includes(x.category),
      ),
    );
  return (
    <Metrics
      values={{
        received: money(totals("Receipt")),
        refunds: money(totals("Refund")),
        netReceipts: money(net),
        cashCollected: money(
          sum(
            rows.filter((x) => x.category === "Receipt" && x.method === "Cash"),
          ),
        ),
        expenses: money(expenses),
        grossProfit: money(
          net -
            totals("Grocery") -
            totals("Supplier payment") -
            totals("Packaging"),
        ),
        operatingProfit: money(net - expenses),
      }}
    />
  );
}
function Dashboard(props) {
  const { d, u, s, api, open, buy, today, busy, menu } = props,
    customer = u.role === "Customer",
    can = (m, a) => s.rights[m]?.includes(a);
  let tabs = customer
    ? [
        "Orders",
        "Subscriptions",
        "Finance",
        "Profile",
        "Support",
        "Rewards",
        "MealChanges",
        "Favorites",
        "Households",
        "Corporate",
        "Ratings",
      ]
    : modules.filter((m) => can(m, "View"));
  const requestedTab = new URLSearchParams(location.search).get("tab");
  const [m, tab] = state(
      customer && tabs.includes(requestedTab) ? requestedTab : tabs[0],
    ),
    [q, search] = state(""),
    [when, setWhen] = state(
      ["Kitchen", "Delivery"].includes(tabs[0]) ? today : "",
    ),
    [filters, filter] = state({});
  const audit = m === "Audit",
    daily = ["Kitchen", "Delivery"].includes(m);
  const forecasts =
    m === "Kitchen" &&
    when > today &&
    !(d.Holidays || []).some((h) => !h.archived && h.date === when)
      ? (d.forecast || [])
          .filter((p) => p.start <= when)
          .flatMap((p) =>
            scheduledMeals(p, when).map((meal) => ({
              id: p.id + meal,
              date: when,
              meal,
              item: p.item,
              status: "Scheduled",
              diet: p.diet,
              ingredients: p.ingredients,
              extras: p.extras,
              quantity: p.quantity,
              slot: p[meal],
            })),
          )
      : [];
  let list = [...(d[m] || []), ...forecasts],
    rows = list
      .filter(
        (x) =>
          (!when ||
            (audit
              ? ist(Date.parse(x.at))
              : x.date || ist(Date.parse(x.created))) === when) &&
          JSON.stringify(x).toLowerCase().includes(q.toLowerCase()) &&
          Object.entries(filters).every(([k, v]) => !v || x[k] === v),
      )
      .sort((a, b) => (b.created || "").localeCompare(a.created || ""));
  function go(t, initialFilters = {}) {
    if (customer) history.replaceState(null, "", "/account?tab=" + t);
    tab(t);
    search("");
    filter(initialFilters);
    setWhen(["Kitchen", "Delivery"].includes(t) ? today : "");
    api({ op: t === "Audit" ? "audit" : "read" });
  }
  async function exportRows(report = false) {
    const response = await api({ op: "export", module: m });
    if (!response) return;
    const exported = report ? response.data.profitability || [] : rows;

    let fields = [...new Set(exported.flatMap((x) => Object.keys(x)))],
      cell = (v) => {
        let a = typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
        return (
          '"' +
          (/^[=+@\-\s]/.test(a) ? "'" : "") +
          a.replaceAll('"', '""') +
          '"'
        );
      };
    download(
      (report ? "Meal profitability" : m) + ".csv",
      [fields, ...exported.map((x) => fields.map((k) => x[k]))]
        .map((r) => r.map(cell).join(","))
        .join("\n"),
    );
  }
  return (
    <>
      <div className="row account">
        <div>
          <small className="eyebrow">
            {u.role} · {u.phone}
          </small>
          <h2>{u.name}</h2>
        </div>
        <button
          className="secondary"
          onClick={async () => {
            if (await api({ op: "logout" })) location.assign("/");
          }}
        >
          <LogOut size={17} />
          Sign out
        </button>
      </div>
      <div className="workspace">
        <div className="side">
          {tabs.map((t) => (
            <button
              key={t}
              className={m === t ? "" : "plain"}
              onClick={() => go(t)}
            >
              {customer && t === "Finance" ? "Payments" : label(t)}
            </button>
          ))}
        </div>
        <main>
          {s.setup && m === "Overview" && (
            <div className="summary-box">
              <strong>Vegetarian kitchen</strong>
              <small>
                {s.setup.test
                  ? "Testing enabled · Keep real customer data out of this environment."
                  : "Before launch, verify SMS delivery and your payment settings."}
              </small>
              <small>
                {s.setup.zones
                  ? "Delivery coverage configured."
                  : "No public delivery areas enabled."}{" "}
                {s.setup.contact
                  ? ""
                  : "Add a contact number for calls and WhatsApp."}
              </small>
            </div>
          )}
          {m === "Overview" && <Attention {...{ d, go, today }} />}
          {s.setup && m === "Overview" && (
            <div className="panel">
              <h3>Service setup</h3>
              <p>
                {s.setup.test ? "Test sign-in" : "SMS sign-in"} ·{" "}
                {s.setup.zones} active delivery areas ·{" "}
                {s.setup.contact
                  ? "Contact configured"
                  : "Contact number missing"}{" "}
                ·{" "}
                {s.setup.online
                  ? "Online checkout enabled"
                  : "Online checkout off"}
              </p>
              <div className="buttons">
                <button onClick={() => go("Zones")}>Manage coverage</button>
                <button onClick={() => go("Settings")}>
                  Contact and payments
                </button>
              </div>
            </div>
          )}
          {customer && ["Orders", "Subscriptions"].includes(m) && (
            <CustomerSummary rows={list} module={m} today={today} />
          )}
          {d.myWork?.length > 0 && (
            <details>
              <summary>My assignments and attendance</summary>
              {d.myWork.map((a) => (
                <p key={a.id}>
                  {a.date} · {a.type} · {a.details}
                </p>
              ))}
            </details>
          )}
          {!m ? (
            <p>No modules assigned. Ask the owner to review your access.</p>
          ) : m === "Overview" ? (
            <Overview {...props} />
          ) : m === "Profile" ? (
            <div className="panel">
              <h3>Profile</h3>
              <p>
                {u.phone} · Referral code <b>{short(u.id)}</b>
              </p>
              <button
                onClick={() => {
                  let name = prompt("Your name", u.name);
                  if (name) api({ op: "profile", name });
                }}
              >
                Edit name
              </button>
              <AddressBook {...props} />
              <PreferencesPanel {...props} />
              <button
                className="secondary"
                onClick={async () => {
                  if (
                    confirm("Sign out on all devices?") &&
                    (await api({ op: "logoutAll" }))
                  )
                    location.replace("/");
                }}
              >
                Sign out everywhere
              </button>
            </div>
          ) : (
            <>
              {customer && m === "Rewards" && <RewardSummary {...props} />}
              {m === "CashChecks" && can(m, "Approve") && (
                <CashReport {...props} />
              )}
              <div className="row bar">
                <h3>{customer && m === "Finance" ? "Payments" : label(m)}</h3>
                {schema[m] &&
                  !["Settings", "Support"].includes(m) &&
                  can(m, "Create") && (
                    <button onClick={() => open({ module: m })}>
                      + Add record
                    </button>
                  )}
                {customer && ["Corporate", "Households"].includes(m) && (
                  <button onClick={() => open({ experience: m })}>
                    {m === "Corporate"
                      ? "Request corporate meals"
                      : "Add family member"}
                  </button>
                )}
                {can(m, "Export") && (
                  <button onClick={() => exportRows()}>Export CSV</button>
                )}
                {daily && (
                  <button onClick={() => window.print()}>Print report</button>
                )}
                {m === "Kitchen" && (
                  <button
                    className="secondary"
                    onClick={() => setWhen(add(today, 1))}
                  >
                    Tomorrow
                  </button>
                )}
                {m === "Subscriptions" && can(m, "Approve") && (
                  <button
                    onClick={() => api({ op: "schedule" }, "Schedule updated")}
                  >
                    Run schedule
                  </button>
                )}
                {customer && m === "Orders" && (
                  <button onClick={() => buy(null)}>Order now</button>
                )}
                {customer && m === "Support" && (
                  <button onClick={() => open({ module: m })}>
                    Get support
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() => api({ op: audit ? "audit" : "read" })}
                >
                  Refresh
                </button>
              </div>
              <div className="row bar">
                <input
                  type="search"
                  placeholder="Search records"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <input
                  aria-label="Filter date"
                  type="date"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
                {(audit
                  ? ["user", "module", "action", "operation"]
                  : ["status", "category", "driver", "type"]
                ).map(
                  (k) =>
                    list.some((x) => x[k]) && (
                      <select
                        key={k}
                        aria-label={"Filter " + k}
                        value={filters[k] || ""}
                        onChange={(e) =>
                          filter({ ...filters, [k]: e.target.value })
                        }
                      >
                        <option value="">All · {label(k)}</option>
                        {[
                          ...new Set(list.map((x) => x[k]).filter(Boolean)),
                        ].map((v) => (
                          <option key={v} value={v}>
                            {k === "user"
                              ? [
                                  ...(d.Customers || []),
                                  ...(d.Staff || []),
                                ].find((p) => p.id === v)?.name || v
                              : d.drivers?.find((x) => x.id === v)?.name || v}
                          </option>
                        ))}
                      </select>
                    ),
                )}
              </div>
              {m === "Kitchen" && forecasts.length > 0 && (
                <p>
                  {forecasts.length} planned subscription meals included.
                  Preparation opens on the service date.
                </p>
              )}
              {m === "Kitchen" && <KitchenReport rows={rows} d={d} />}
              {m === "Delivery" && (
                <Metrics
                  values={{
                    pending: rows.filter((x) => x.status !== "Delivered")
                      .length,
                    completed: rows.filter((x) => x.status === "Delivered")
                      .length,
                  }}
                />
              )}
              {m === "Delivery" && <DeliveryReport rows={rows} />}
              {m === "Finance" && !customer && (
                <>
                  <Finance rows={rows} />
                  <CostReport rows={d.profitability || []} />
                  {can(m, "Export") && (
                    <button onClick={() => exportRows(true)}>
                      Export profitability CSV
                    </button>
                  )}
                </>
              )}
              {m === "Stock" && (
                <p>
                  Enter a purchase cost only for cash paid immediately. Record
                  later supplier payments separately.
                </p>
              )}
              {audit && (
                <p>{rows.length} matching events · Times shown in India</p>
              )}
              {!rows.length && (
                <div className="dashboard-empty">
                  <Tiffin />
                  <p>No matching records yet.</p>
                </div>
              )}
              {rows.map((x) => (
                <Record key={x.id} {...props} {...{ x, m, can, customer }} />
              ))}
            </>
          )}
        </main>
      </div>
    </>
  );
}
function Record({ x, m, can, customer, u, d, api, open, buy, menu, today }) {
  const id = x.id,
    sub = m === "Subscriptions",
    bill = sub || m === "Orders",
    closed = ["Review required", "Cancelled", "Refunded"].includes(x.status),
    driver = d.drivers?.find((a) => a.id === x.driver);
  function act(op, extra = {}, why = false) {
    let reason = why ? prompt("Reason or reference") : op;
    if (reason) api({ op, module: m, id, reason, ...extra }, "Updated");
  }
  let next = {
    Pending: "Confirmed",
    Confirmed: "Preparing",
    Preparing: "Ready",
    Ready: "Out for Delivery",
    "Out for Delivery": "Delivered",
  }[x.status];
  let title =
    x.item ||
    x.title ||
    x.company ||
    x.kind ||
    x.name ||
    x.category ||
    x.action ||
    x.type ||
    x.code ||
    x.movement ||
    x.role ||
    m;
  let allowEdit =
    schema[m] &&
    !["Stock", "Finance", "Support"].includes(m) &&
    can(m, "Edit") &&
    x.role !== "Owner";
  return (
    <section className="panel record-card">
      <div className="row record-heading">
        <h3>{title}</h3>
        <b>{x.archived ? "Inactive" : x.status || x.module || short(id)}</b>
      </div>
      <dl className="record-fields">
        {Object.entries(x)
          .filter(
            ([k, v]) =>
              ![
                "id",
                "photo",
                "ingredients",
                "updated",
                "history",
                "before",
                "after",
                "archived",
                "item",
                "status",
                "gateway",
                "thankYou",
                "extras",
                "recipient",
                "moves",
                "archived",
                "ingredients",
                "requestId",
                "street",
                "pin",
                ...(customer
                  ? ["customer", "subscription", "skips", "paused"]
                  : []),
                "menu",
                "zone",
                "driver",
                "name",
                "otp",
              ].includes(k) &&
              v !== "" &&
              v != null,
          )
          .map(([k, v]) => (
            <div key={k}>
              <dt>{label(k)}</dt>
              <dd>
                {k === "created" || k === "at"
                  ? new Date(v).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })
                  : k === "employee"
                    ? d.Staff?.find((a) => a.id === v)?.name || v
                    : k === "ingredient"
                      ? d.Inventory?.find((a) => a.id === v)?.name || v
                      : [
                            "amount",
                            "price",
                            "balance",
                            "total",
                            "charge",
                          ].includes(k) && !["Inventory", "Stock"].includes(m)
                        ? money(v)
                        : String(v)}
              </dd>
            </div>
          ))}
      </dl>
      {x.thankYou && <p className="summary-box">{x.thankYou}</p>}
      {!!x.extras?.length && (
        <p>
          {x.extras
            .map((extra) => extra.quantity + " × " + extra.name)
            .join(" · ")}
        </p>
      )}
      {x.recipient && <p>For {x.recipient.name}</p>}
      {x.item && (
        <small>
          #{short(id)} · {x.name} {driver && " · " + driver.name}
        </small>
      )}
      {bill && x.status === "Review required" && (
        <div className="summary-box">
          <b>Meal retired · Service on hold</b>
          <small>
            {customer
              ? "Please contact Support with this reference to resolve your order."
              : "Contact the customer, review payments and record the agreed resolution. No replacement has been ordered."}
          </small>
          {customer && <a href="/account?tab=Support">Open support</a>}
          {u.role === "Owner" && (
            <button
              onClick={() => {
                const reason = prompt(
                  "Record the agreement and payment reference before cancelling. This does not issue a refund.",
                );
                if (reason?.trim()) act("retireOrder", { reason });
              }}
            >
              Record resolution and cancel
            </button>
          )}
        </div>
      )}
      {customer && m === "Orders" && !closed && <Progress status={x.status} />}
      {x.otp && !closed && x.status !== "Delivered" && (
        <p>
          Delivery code <b>{x.otp}</b> · Share on arrival only
        </p>
      )}
      {m === "Inventory" && (x.balance || 0) <= x.minimum && <b>Low stock</b>}
      {sub && x.status === "Active" && x.end <= add(today, 3) && (
        <b>Renew soon</b>
      )}
      {x.history && (
        <details>
          <summary>Status history</summary>
          {x.history.map((h) => (
            <p key={h.at}>
              {h.state} · {new Date(h.at).toLocaleString()}
            </p>
          ))}
        </details>
      )}
      {m === "Customers" && (
        <details>
          <summary>Customer history</summary>
          {["Orders", "Subscriptions", "Finance", "Support"].map((t) => (
            <div key={t}>
              <b>{t}</b>
              {d[t]
                ?.filter((a) => a.customer === id)
                .map((a) => (
                  <p key={a.id}>
                    {short(a.id)} · {a.item || a.category || a.details} ·{" "}
                    {a.status} · {money(a.amount ?? a.total ?? 0)}{" "}
                    {a.balance > 0 && " due " + money(a.balance)}
                  </p>
                ))}
            </div>
          ))}
        </details>
      )}
      {m === "Audit" && <small>Event #{x.id}</small>}
      {m === "Audit" && (
        <details>
          <summary>Previous and new values</summary>
          <pre>
            {JSON.stringify({ before: x.before, after: x.after }, null, 2)}
          </pre>
        </details>
      )}
      <div className="buttons">
        {customer &&
          m === "Favorites" &&
          menu.some((item) => item.id === x.menu) && (
            <button
              onClick={() => buy(menu.find((item) => item.id === x.menu))}
            >
              Order favorite
            </button>
          )}
        {customer && m === "Favorites" && (
          <button
            className="secondary"
            onClick={() => act("favorite", { menu: x.menu })}
          >
            Remove favorite
          </button>
        )}
        {customer && m === "Households" && (
          <button
            className="secondary"
            onClick={() =>
              confirm("Remove this household member?") &&
              act("household", { remove: true })
            }
          >
            Remove member
          </button>
        )}
        {m === "Orders" &&
          can("Orders", "Edit") &&
          x.status === "Delivered" && (
            <button
              className="secondary"
              onClick={() => act("thankYou", {}, true)}
            >
              {x.thankYou ? "Edit thank-you note" : "Send thank-you note"}
            </button>
          )}
        {customer && m === "Orders" && x.status === "Delivered" && (
          <button
            onClick={() => {
              const rating = prompt("Rate this meal from 1 to 5");
              if (rating)
                act("rateMeal", {
                  rating,
                  details: prompt("Optional feedback") || "",
                });
            }}
          >
            Rate meal
          </button>
        )}
        {m === "Corporate" &&
          x.status === "Requested" &&
          can(m, "Approve") &&
          ["Approved", "Declined"].map((state) => (
            <button
              key={state}
              onClick={() => act("corporateReview", { state }, true)}
            >
              {state === "Approved" ? "Approve request" : "Decline request"}
            </button>
          ))}
        {customer &&
          m === "Corporate" &&
          x.status === "Approved" &&
          x.date >= today && (
            <button
              onClick={() =>
                buy(null, 1, u, null, {
                  day: x.date,
                  meal: x.meal,
                  corporate: x,
                })
              }
            >
              Checkout corporate order
            </button>
          )}
        {m === "Delivery" &&
          x.status === "Out for Delivery" &&
          can("Delivery", "Edit") && (
            <button
              className="secondary"
              onClick={() => act("deliveryIssue", { module: "Orders" }, true)}
            >
              Report failed delivery
            </button>
          )}
        {m === "Delivery" &&
          x.status === "Delivery failed" &&
          u.role !== "Delivery Personnel" &&
          can("Delivery", "Edit") && (
            <button
              onClick={() => act("retryDelivery", { module: "Orders" }, true)}
            >
              Retry delivery
            </button>
          )}
        {bill &&
          (customer || can(m, "Approve")) &&
          ((sub && x.status === "Active") ||
            (!x.subscription &&
              ["Pending", "Confirmed", "Payment Pending"].includes(x.status) &&
              slotTime(x.date, x.slot) >
                Date.now() +
                  Number(d.Settings[0]?.cancelHours || 0) * 3600000)) && (
            <button
              className="secondary"
              onClick={() => open({ changeRecord: x, changeModule: m })}
            >
              {sub ? "Skip or move meal" : "Change delivery date"}
            </button>
          )}
        {allowEdit && (
          <button onClick={() => open({ module: m, record: x })}>Edit</button>
        )}
        {[
          "Customers",
          "Staff",
          "Menu",
          "Zones",
          "Inventory",
          "Holidays",
          "Coupons",
          "Permissions",
        ]
          .concat(
            Object.keys(advancedSchema).filter(
              (module) => module !== "MealCosts",
            ),
          )
          .includes(m) &&
          x.role !== "Owner" &&
          can(m, "Archive") && (
            <button
              className="secondary"
              onClick={() => act("archive", {}, true)}
            >
              {x.archived ? "Restore" : "Archive"}
            </button>
          )}
        {m === "Support" && x.status === "Open" && can(m, "Approve") && (
          <button onClick={() => act("resolve", {}, true)}>
            Reply and resolve
          </button>
        )}
        {m === "Delivery" &&
          d.drivers &&
          can(m, "Edit") &&
          !["Cancelled", "Refunded", "Delivered"].includes(x.status) && (
            <select
              aria-label="Assign driver"
              value={x.driver || ""}
              onChange={(e) => act("assign", { driver: e.target.value })}
            >
              <option value="">Assign driver</option>
              {d.drivers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {a.area}
                </option>
              ))}
            </select>
          )}
        {next &&
          ((["Preparing", "Ready"].includes(next) &&
            m === "Kitchen" &&
            can(m, "Edit")) ||
            (m === "Orders" &&
              can(m, "Edit") &&
              ["Confirmed", "Preparing", "Ready"].includes(next)) ||
            (m === "Delivery" &&
              can(m, "Edit") &&
              ["Out for Delivery", "Delivered"].includes(next))) && (
            <button
              onClick={() =>
                act("status", {
                  module: "Orders",
                  state: next,
                  otp:
                    next === "Delivered"
                      ? prompt("Customer delivery code")
                      : undefined,
                })
              }
            >
              Mark {next}
            </button>
          )}
        {bill && !x.subscription && !closed && (
          <>
            {(customer || can(m, "Approve")) &&
              [
                "Active",
                "Paused",
                "Confirmed",
                "Pending",
                "Payment Pending",
              ].includes(x.status) && (
                <button
                  className="secondary"
                  onClick={() => act("cancel", {}, true)}
                >
                  Cancel
                </button>
              )}
            {sub &&
              ["Active", "Paused"].includes(x.status) &&
              (customer || can(m, "Approve")) && (
                <button
                  onClick={() =>
                    act(x.status === "Active" ? "pause" : "resume", {}, true)
                  }
                >
                  {x.status === "Active"
                    ? "Pause future days"
                    : "Resume tomorrow"}
                </button>
              )}
            {customer && x.balance > 0 && x.method === "Online" && (
              <button onClick={() => pay(api, m, id)}>Pay online</button>
            )}
            {!x.balance && (
              <button
                onClick={() =>
                  download(
                    "invoice-" + short(id) + ".txt",
                    [
                      "Tiffinly · Lucknow",
                      "Payment invoice " + id,
                      x.created,
                      x.name,
                      x.address,
                      x.item,
                      x.meal || x.meals.join(" + "),
                      x.date || x.start + " to " + x.end,
                      "Paid " + money(x.total) + " · " + x.method,
                    ].join("\n"),
                  )
                }
              >
                Download invoice
              </button>
            )}
          </>
        )}
        {bill && customer && menu.some((a) => a.id === x.menu) && (
          <button
            className="secondary"
            onClick={() =>
              buy(
                menu.find((a) => a.id === x.menu),
                x.days || 1,
                u,
                x,
              )
            }
          >
            {sub ? "Renew" : "Order again"}
          </button>
        )}
        {m === "Delivery" && x.phone && (
          <>
            <a href={"tel:+91" + x.phone}>
              <Phone size={16} />
              Call customer
            </a>
            <a
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(x.address + ", Lucknow, India")
              }
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={16} />
              Directions
            </a>
          </>
        )}
        {(bill || m === "Delivery") &&
          !closed &&
          x.balance > 0 &&
          x.method === "COD" &&
          (can("Finance", "Create") ||
            (x.driver === u.id && can("Delivery", "Approve"))) && (
            <button
              onClick={() =>
                confirm("Confirm cash received " + money(x.balance) + "?") &&
                act("collect", {
                  module: x.subscription
                    ? "Subscriptions"
                    : m === "Delivery"
                      ? "Orders"
                      : m,
                  id: x.subscription || id,
                })
              }
            >
              Record cash {money(x.balance)}
            </button>
          )}
        {bill &&
          !x.subscription &&
          x.status === "Cancelled" &&
          !x.balance &&
          can("Finance", "Approve") && (
            <button onClick={() => act("refund", {}, true)}>
              Record completed refund
            </button>
          )}
      </div>
    </section>
  );
}
function AddressForm({ record, zones, api, busy, open }) {
  const [zone, pick] = state(
    zones.find((z) => z.id === record.zone) || zones[0],
  );
  if (!zone) return <p>No delivery zones are active.</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await api(
            {
              ...Object.fromEntries(new FormData(e.target)),
              op: "saveAddress",
              id: record.id,
            },
            "Address saved",
          )
        )
          open(null);
      }}
    >
      <h3>{record.id ? "Edit" : "Add"} address</h3>
      <label>
        Delivery area
        <select
          name="zone"
          value={zone.id}
          onChange={(e) => pick(zones.find((z) => z.id === e.target.value))}
        >
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Street and house number
        <input
          name="address"
          minLength={5}
          maxLength={299}
          required
          defaultValue={record.address}
        />
      </label>
      <label>
        Pincode
        <input
          name="pin"
          inputMode="numeric"
          required
          pattern="[0-9]{6}"
          placeholder={zone.pincodes}
          defaultValue={record.pin}
        />
      </label>
      <small>Accepted pincodes · {zone.pincodes}</small>
      <button disabled={busy}>Save address</button>
    </form>
  );
}
function AddressBook({ d, api, open, zones, busy }) {
  return (
    <div className="address-book">
      <h3>Saved addresses</h3>
      {d.Addresses.map((a) => (
        <div className="summary-box" key={a.id}>
          <strong>{a.address}</strong>
          <small>
            {zones.find((z) => z.id === a.zone)?.name ||
              "Outside delivery area"}{" "}
            · {a.pin} {a.preferred ? "· Default" : ""}
          </small>
          <div className="buttons">
            <button onClick={() => open({ addressRecord: a })}>Edit</button>
            {!a.preferred && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  api(
                    { op: "defaultAddress", id: a.id },
                    "Default address saved",
                  )
                }
              >
                Make default
              </button>
            )}
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                confirm(
                  "Remove this saved address? Existing orders will keep their delivery address.",
                ) && api({ op: "removeAddress", id: a.id }, "Address removed")
              }
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <button onClick={() => open({ addressRecord: {} })}>Add address</button>
    </div>
  );
}
function CustomerSummary({ rows, module, today }) {
  const confirmed = rows.find(
    (r) => r.id === new URLSearchParams(location.search).get("confirmed"),
  );
  const upcoming = rows
    .filter(
      (x) =>
        x.date >= today &&
        ![
          "Skipped",
          "Delivery failed",
          "Review required",
          "Cancelled",
          "Delivered",
          "Refunded",
          "Payment Pending",
        ].includes(x.status),
    )
    .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot))[0];
  const active = rows.filter((x) => x.status === "Active");
  const due = sum(
    rows.filter(
      (x) => !["Review required", "Cancelled", "Refunded"].includes(x.status),
    ),
    "balance",
  );
  return (
    <>
      {confirmed && (
        <div role="status" className="summary-box">
          <b>
            {module === "Orders" ? "Order received" : "Subscription received"} ·
            #{short(confirmed.id)}
          </b>
          <small>
            {confirmed.item} · {money(confirmed.total)} · {confirmed.status}
          </small>
        </div>
      )}
      {rows.length > 0 && (
        <div className="metrics">
          {module === "Orders" ? (
            <div>
              Next delivery
              <b>
                {upcoming
                  ? date(upcoming.date) + " · " + upcoming.slot
                  : "None scheduled"}
              </b>
              {upcoming?.item} {upcoming?.status}
            </div>
          ) : (
            <div>
              Active plans<b>{active.length}</b>
              {sum(active, "remaining")} meals remaining
            </div>
          )}
          <div>
            Amount due<b>{money(due)}</b>For these {module.toLowerCase()}
          </div>
        </div>
      )}
    </>
  );
}
function Attention({ d, go, today }) {
  const pending = d.Orders?.filter((o) => o.status === "Pending").length;
  const low =
    d.Inventory?.filter((i) => !i.archived && (i.balance || 0) <= i.minimum) ||
    [];
  const support = d.Support?.filter((t) => t.status === "Open").length;
  const ending = d.Subscriptions?.filter(
    (s) => s.status === "Active" && s.end <= add(today, 3),
  ).length;
  const holds = ["Orders", "Subscriptions"].filter((m) =>
    d[m]?.some((x) => x.status === "Review required"),
  );
  if (!pending && !low.length && !support && !ending && !holds.length)
    return null;
  return (
    <section className="panel">
      <h3>Needs attention</h3>
      <div className="buttons">
        {holds.map((m) => (
          <button key={m} onClick={() => go(m, { status: "Review required" })}>
            Review retired meals · {m}
          </button>
        ))}
        {pending > 0 && (
          <button onClick={() => go("Orders", { status: "Pending" })}>
            {pending} awaiting confirmation
          </button>
        )}
        {support > 0 && (
          <button onClick={() => go("Support", { status: "Open" })}>
            {support} open requests
          </button>
        )}
        {ending > 0 && (
          <button onClick={() => go("Subscriptions", { status: "Active" })}>
            {ending} plans ending soon
          </button>
        )}
        {low.length > 0 && (
          <button onClick={() => go("Inventory")}>
            Low stock · {low.length}
          </button>
        )}
      </div>
      {low.length > 0 && (
        <p>
          {low
            .map((i) => i.name + " · " + (i.balance || 0) + " " + i.unit)
            .join(" / ")}
        </p>
      )}
    </section>
  );
}
function Progress({ status }) {
  const steps = [
    "Confirmed",
    "Preparing",
    "Ready",
    "Out for Delivery",
    "Delivered",
  ];
  const done = steps.indexOf(status) + 1;
  return (
    <div className="order-progress" aria-label={"Order progress · " + status}>
      {steps.map((s, i) => (
        <span key={s} title={s} className={i < done ? "done" : ""} />
      ))}
    </div>
  );
}
