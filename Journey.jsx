import React from "react";

export function Basket() {
  return (
    <>
      <g className="greens">
        <path d="M66 65Q39 70 34 33Q61 34 66 65Z" fill="#72ad72" />
        <path d="M55 50Q69 34 58 18Q40 32 55 50Z" fill="#a0cc72" />
        <path d="M64 66L42 41M55 49L58 29" />
        <path d="M98 68Q89 31 126 25Q130 59 98 68Z" fill="#78b77a" />
        <path d="M101 61L119 36M118 46L111 49L110 39" />
        <path
          d="M77 43Q65 31 73 28Q79 26 81 37Q78 17 86 18Q95 20 88 37Q99 25 102 31Q105 37 89 44Z"
          fill="#569552"
        />
        <path d="M76 84Q69 53 72 43Q79 37 94 44Q98 52 76 84Z" fill="#ff903b" />
        <path d="M74 49L81 51M85 57L91 58" />
      </g>
      <path
        d="M99 85C75 76 88 49 103 55C120 43 133 70 114 83Z"
        fill="#f1633e"
      />
      <path d="M98 50L104 57L113 53M97 58L104 57L111 61" />
      <path
        d="M33 70L40 99Q42 106 50 106H111Q120 106 121 99L128 70Z"
        fill="#f5bc59"
      />
      <rect x="29" y="65" width="103" height="10" rx="5" fill="#fff6cc" />
      <path d="M51 83L54 97M66 83L67 97M81 83V97M96 83L95 97M111 83L108 97" />
    </>
  );
}
export function Pot() {
  return (
    <>
      <g className="steam" stroke="#d36a39">
        <path d="M61 40C45 27 70 28 58 13M82 34C68 21 91 19 81 7M101 39C88 29 111 25 100 15" />
      </g>
      <path
        d="M42 74H29Q12 58 37 61M119 74H132Q150 58 124 61"
        strokeWidth="5"
      />
      <path
        d="M33 57L40 88Q46 105 64 105H98Q117 105 121 88L128 57Z"
        fill="#f18b50"
      />
      <path d="M37 73H124M41 88H120" stroke="#b64f2c" />
      <path
        d="M38 77l9 7 9-7 9 7 8-7 9 7 8-7 9 7 9-7 8 7 6-6"
        stroke="#fff6cc"
      />
      <g className="lid">
        <path d="M73 46V38H89V46" strokeWidth="5" />
        <path d="M35 56Q47 42 81 42Q115 42 127 56" fill="#bcdbb8" />
        <rect x="30" y="54" width="102" height="9" rx="4" fill="#fff6cc" />
        <path d="M58 49L69 47" stroke="white" />
      </g>
    </>
  );
}
export function Scooter() {
  return (
    <>
      <path
        className="breeze"
        d="M17 67H34M7 77H26M19 87H23"
        stroke="#da6936"
      />
      <g className="ride">
        {[49, 123].map((x) => (
          <g key={x}>
            <circle cx={x} cy="92" r="14" fill="#244f3e" />
            <circle cx={x} cy="92" r="7" fill="#fff6cc" />
            <circle cx={x} cy="92" r="2" fill="#244f3e" />
          </g>
        ))}
        <path
          d="M29 87Q28 64 55 62H76L82 81H98Q112 61 101 45L97 36H111L124 77L111 80L105 90H77Z"
          fill="#f9b83e"
        />
        <path
          d="M32 88Q50 62 69 89H77Q74 69 54 68Q30 68 26 88Z"
          fill="#f5843e"
        />
        <path d="M105 86Q111 65 136 78L140 85Q120 79 105 91Z" fill="#f5843e" />
        <path d="M97 35L91 28H82M114 34L108 21" />
        <circle cx="107" cy="17" r="6" fill="#bde3dc" />
        <path d="M98 40V34L116 30V45Z" fill="#fff2ac" />
        <rect x="50" y="54" width="33" height="9" rx="4" fill="#244f3e" />
        <rect x="27" y="29" width="32" height="32" rx="6" fill="#71ac71" />
        <path d="M37 28V23H49V28M27 38H59" />
        <path
          d="M39 54Q32 42 50 43Q51 56 39 54ZM39 54L45 48"
          fill="#fff5cf"
          strokeWidth="1.7"
        />
      </g>
    </>
  );
}
function Hearth() {
  return (
    <>
      <path d="M36 55 80 19l44 36v48H36Z" fill="#f1cc83" />
      <path
        d="m28 60 52-43 52 43M66 103V69h28v34M49 65h10v16H49zm52 0h10v16h-10z"
        fill="#fff6d7"
      />
      <path d="M71 51c-9-11 5-18 9-8 5-10 18-3 9 8l-9 7Z" fill="#bf6949" />
    </>
  );
}
function Pack() {
  return (
    <>
      <rect x="43" y="46" width="74" height="59" rx="13" fill="#a6b295" />
      <path d="M43 68h74M43 87h74M54 57h14m-14 20h14m-14 19h14" />
      <g className="lid">
        <rect x="39" y="40" width="82" height="10" rx="5" fill="#fff6cc" />
        <path d="M66 40v-9q0-4 5-4h18q5 0 5 4v9" />
      </g>
    </>
  );
}
function Thali() {
  return (
    <>
      <ellipse cx="80" cy="68" rx="58" ry="40" fill="#e3e5d4" />
      <ellipse cx="80" cy="68" rx="51" ry="34" />
      <path d="M43 78q-4-22 15-26t25 17q6 17-15 21T43 78Z" fill="#e5a84e" />
      <path d="m49 69 5 2m8 6 4 2m-7-18 4 1" />
      <circle cx="94" cy="56" r="13" fill="#c46d43" />
      <circle cx="111" cy="77" r="13" fill="#9fae76" />
      <path d="m84 84 5 3m4-8 5 4m-13-6 4 2" stroke="#8f6448" />
    </>
  );
}
const steps = [
  [Basket, "Ingredients", "Vegetables, grains and spices."],
  [Hearth, "Home kitchen", "A menu built around familiar vegetarian meals."],
  [Pot, "Cooking", "Dal, sabzi and rotis for your thali."],
  [Pack, "Packing", "Lunch or dinner, ready for the journey."],
  [Scooter, "Delivery", "Set an available delivery slot."],
  [Thali, "At your door", "Share your delivery code on arrival."],
];
export default function Journey() {
  return (
    <section className="wrap section journey">
      <small className="eyebrow">HOW IT WORKS</small>
      <h2>Humare kitchen se seedha aapke ghar tak.</h2>
      <ol>
        {steps.map(([Picture, title, copy]) => (
          <li key={title}>
            <svg
              viewBox="0 0 160 120"
              fill="none"
              stroke="#1d503c"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                d="M36 99Q-2 60 43 28Q104 -5 132 51Q147 80 116 100Z"
                fill="#fff0cb"
                stroke="none"
              />
              <ellipse
                cx="80"
                cy="106"
                rx="57"
                ry="5"
                fill="#e5e7cf"
                stroke="none"
              />
              <Picture />
            </svg>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
