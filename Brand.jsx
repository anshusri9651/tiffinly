import React, { useEffect, useRef } from "react";
import { Basket, Pot, Scooter } from "./Journey.jsx";

export function Floral({ className = "" }) {
  return (
    <svg
      className={"nawabi-floral " + className}
      viewBox="0 0 130 83"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M65 77C50 48 31 52 4 42c24 0 39 1 51 16M65 77c15-29 34-25 61-35-24 0-39 1-51 16M65 74V33m0 16C48 39 43 32 31 28c0 13 10 22 23 21m11 0c17-10 22-17 34-21 0 13-10 22-23 21" />
      <path d="M65 35C55 27 48 18 58 15c2-7 11-7 14 0 10 3 3 12-7 20Zm0-5c-5-5-7-8 0-13 7 5 5 8 0 13ZM23 43c-10-1-15-9-13-18 10 3 14 9 13 18Zm84 0c10-1 15-9 13-18-10 3-14 9-13 18Z" />
      <circle cx="65" cy="5" r="2" />
      <circle cx="27" cy="19" r="2" />
      <circle cx="103" cy="19" r="2" />
    </svg>
  );
}

export function KitchenHero() {
  const scene = useRef(null);
  function move(event) {
    const node = scene.current;
    if (
      !node ||
      !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)")
        .matches
    )
      return;
    const bounds = node.getBoundingClientRect();
    node.style.setProperty(
      "--drift-x",
      ((event.clientX - bounds.left) / bounds.width - 0.5) * 7 + "px",
    );
    node.style.setProperty(
      "--drift-y",
      ((event.clientY - bounds.top) / bounds.height - 0.5) * 7 + "px",
    );
  }
  function reset() {
    scene.current?.style.removeProperty("--drift-x");
    scene.current?.style.removeProperty("--drift-y");
  }
  return (
    <div
      className="kitchen-frame"
      ref={scene}
      onPointerMove={move}
      onPointerLeave={reset}
    >
      <div className="kitchen-scene">
        <img
          className="kitchen-picture"
          src="/nawabi-kitchen.webp"
          width="1100"
          height="1100"
          fetchPriority="high"
          alt="A home cook prepares rotis in a sunlit Lucknow kitchen beside a brass vegetarian thali"
        />
        <svg
          aria-hidden="true"
          className="kitchen-motion"
          viewBox="0 0 100 100"
        >
          <g
            className="hero-steam"
            fill="none"
            stroke="#fff5da"
            strokeWidth=".55"
            strokeLinecap="round"
          >
            <path d="M51 66c-3-3 4-5 1-9m4 9c-4-4 4-6 1-11m4 10c-2-3 3-5 1-8" />
          </g>
          <g
            className="floating-leaf"
            style={{ "--leaf-x": "89px", "--leaf-y": "22px" }}
          >
            <path d="M1 4C-1 0 2-3 6-4C7 0 5 4 1 4Zm0 0 3-5" />
          </g>
          <g
            className="floating-leaf second"
            style={{ "--leaf-x": "12px", "--leaf-y": "80px" }}
          >
            <path d="M1 4C-1 0 2-3 6-4C7 0 5 4 1 4Zm0 0 3-5" />
          </g>
        </svg>
      </div>
      <svg
        viewBox="0 0 500 210"
        preserveAspectRatio="none"
        className="arch-outline"
        aria-hidden="true"
      >
        <path d="M1 209Q1 160 41 135Q43 98 88 85Q105 53 155 49Q189 19 250 1Q311 19 345 49Q395 53 412 85Q457 98 459 135Q499 160 499 209" />
      </svg>
    </div>
  );
}

function Roti() {
  return (
    <>
      <path
        d="M35 85q0-31 45-34 45 3 45 34t-45 28Q35 111 35 85Z"
        fill="#d9a441"
      />
      <path
        d="M47 83q0-22 34-23 34 1 34 23t-34 23Q47 106 47 83Z"
        fill="#f8df9c"
      />
      <path
        d="m43 54-12 8a5 5 0 0 1-6-8l13-9m77-14 14-8a5 5 0 0 1 5 8l-14 9"
        fill="#a94f35"
      />
      <path
        d="m40 43 71-18a6 6 0 0 1 5 13L45 57a7 7 0 0 1-5-14Z"
        fill="#bc754a"
      />
    </>
  );
}
export function Tiffin({ opens = false }) {
  return (
    <svg
      viewBox="0 0 160 120"
      aria-hidden="true"
      className={opens ? "tiffin tiffin-open" : "tiffin"}
      fill="none"
      stroke="#536b45"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="80" cy="107" rx="46" ry="5" fill="#eee3ce" stroke="none" />
      <rect x="41" y="48" width="78" height="55" rx="12" fill="#e0e6d5" />
      <path d="M41 67h78M41 85h78M57 57h10m-10 19h10m-10 19h10" />
      <path d="M37 53v36m86-36v36" stroke="#a94f35" />
      <g className="tiffin-lid">
        <rect x="37" y="40" width="86" height="11" rx="5.5" fill="#fff6dd" />
        <path d="M65 40v-7q0-6 7-6h16q7 0 7 6v7" />
      </g>
    </svg>
  );
}

const features = [
  [Pot, "Freshly prepared meals", "Vegetarian lunches and dinners."],
  [
    Roti,
    "Everyday home-style taste",
    "Familiar favourites like dal, roti and seasonal sabzi.",
  ],
  [
    Basket,
    "Carefully selected ingredients",
    "See what comes in each thali before you order.",
  ],
  [
    Scooter,
    "Delivered with care",
    "Choose an available slot for your Lucknow address.",
  ],
];

export function Story({ standalone = false }) {
  return (
    <section id="story" className="story-band">
      <div className="wrap section story-grid">
        <figure>
          <img
            src="/home-kitchen.webp"
            loading="lazy"
            width="1080"
            height="1100"
            alt="Illustrated home cook preparing rotis with fresh vegetables and spices nearby"
          />
        </figure>
        <div>
          <small className="eyebrow">Our story</small>
          {standalone ? (
            <h1>Sirf Khana Nahi, Ghar Ka Ehsaas.</h1>
          ) : (
            <h2>Sirf Khana Nahi, Ghar Ka Ehsaas.</h2>
          )}
          <p>
            Some days, all you want is a roti, a bowl of dal and a sabzi you
            know by heart. That familiar vegetarian thali is what Tiffinly
            offers in Lucknow.
          </p>
          <p>
            Order a single thali when you need one, or plan your lunches and
            dinners around the week ahead.
          </p>
          <a className="cta secondary" href="/menu">
            See what’s cooking <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
      <div className="wrap preparation-strip">
        <div>
          <small className="eyebrow">The vegetarian table</small>
          <h3>Rolled, cooked and packed for your day.</h3>
          <p>
            Pick a thali, choose portions and spice preferences, and select a
            delivery slot that suits you.
          </p>
        </div>
        <img
          src="/thali.jpg"
          loading="lazy"
          width="1254"
          height="1254"
          alt="A steel plate arranged with roti, rice, paneer, dal, sabzi and salad"
        />
        <img
          src="/family-table.webp"
          loading="lazy"
          width="1080"
          height="720"
          alt="Illustration of a family sharing a vegetarian meal around the table"
        />
      </div>
    </section>
  );
}

export function FamilyTable() {
  return (
    <section className="family-band">
      <div className="wrap section family-grid">
        <figure>
          <img
            src="/nawabi-family.webp"
            width="1100"
            height="734"
            loading="lazy"
            alt="A family shares a vegetarian meal around a dining table"
          />
        </figure>
        <div>
          <Floral />
          <h2>
            Khushiyon Ka Swaad,
            <br /> Apno Ke Saath.
          </h2>
          <p>
            A familiar meal between classes, at the office, or around the family
            table. Choose a plan for yourself or arrange meals for someone at
            home using a household profile.
          </p>
          <div className="buttons">
            <a className="cta" href="/plans">
              Explore meal plans
            </a>
            <a className="story-link" href="/account?tab=Corporate">
              Arrange office lunches <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section
      className="wrap section feature-grid"
      aria-label="The Tiffinly kitchen"
    >
      {features.map(([Drawing, title, copy]) => (
        <article key={title}>
          <svg
            viewBox="0 0 160 120"
            fill="none"
            stroke="#536b45"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <Drawing />
          </svg>
          <h3>{title}</h3>
          <p>{copy}</p>
        </article>
      ))}
    </section>
  );
}

export function useStorefrontMotion(path, menuLength, day, meal) {
  useEffect(() => {
    if (
      !window.IntersectionObserver ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const elements = document.querySelectorAll(
      ".story-grid, .family-grid, .preparation-strip, .feature-grid article, .plan-section article, .journey li, #menu .heading, #menu article",
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("arrived");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [path, menuLength, day, meal]);
}
