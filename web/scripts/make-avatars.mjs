// Draws the CapyGuard crew as original SVG capybaras (no external art). Run: node scripts/make-avatars.mjs
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "../public/capy");
fs.mkdirSync(OUT, { recursive: true });

const fur = "#B07A52", furDark = "#8E5E3D", snout = "#9A6845", ink = "#3B2416";

function capybara({ bg, accessory = "", extra = "", eyes = "calm" }) {
  const eyeShapes =
    eyes === "calm"
      ? `<path d="M68 96 q9 7 18 0" stroke="${ink}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
         <path d="M114 96 q9 7 18 0" stroke="${ink}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
      : `<circle cx="77" cy="96" r="6.5" fill="${ink}"/><circle cx="123" cy="96" r="6.5" fill="${ink}"/>
         <circle cx="79" cy="94" r="2" fill="#fff"/><circle cx="125" cy="94" r="2" fill="#fff"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs><clipPath id="c"><circle cx="100" cy="100" r="98"/></clipPath></defs>
  <g clip-path="url(#c)">
  <circle cx="100" cy="100" r="98" fill="${bg}"/>
  <ellipse cx="100" cy="188" rx="78" ry="34" fill="${furDark}"/>
  <ellipse cx="58" cy="58" rx="13" ry="11" fill="${furDark}"/>
  <ellipse cx="142" cy="58" rx="13" ry="11" fill="${furDark}"/>
  <rect x="42" y="52" width="116" height="110" rx="46" fill="${fur}"/>
  <ellipse cx="100" cy="134" rx="44" ry="27" fill="${snout}"/>
  <ellipse cx="86" cy="126" rx="5" ry="3.6" fill="${ink}"/>
  <ellipse cx="114" cy="126" rx="5" ry="3.6" fill="${ink}"/>
  <path d="M90 142 q10 7 20 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  ${eyeShapes}
  <ellipse cx="62" cy="114" rx="9" ry="5.5" fill="#E89A8C" opacity=".65"/>
  <ellipse cx="138" cy="114" rx="9" ry="5.5" fill="#E89A8C" opacity=".65"/>
  ${extra}
  </g>
  ${accessory}
</svg>
`;
}

const yuzuFruit = (x, y, r = 17) => `
  <circle cx="${x}" cy="${y}" r="${r}" fill="#F6C945" stroke="#D9A21E" stroke-width="2.5"/>
  <circle cx="${x - r * 0.35}" cy="${y - r * 0.3}" r="${r * 0.22}" fill="#FCE38A"/>
  <path d="M${x + 2} ${y - r} q8 -12 20 -8 q-8 10 -20 8z" fill="#5E9E4B"/>`;

const avatars = {
  mochi: capybara({
    bg: "#F8D3DC",
    eyes: "open",
    accessory: `
  <line x1="70" y1="10" x2="132" y2="56" stroke="#C99A5B" stroke-width="4" stroke-linecap="round"/>
  <circle cx="84" cy="22" r="12" fill="#F4A6B8"/><circle cx="101" cy="35" r="12" fill="#FFFDF7" stroke="#EADFCB" stroke-width="2"/><circle cx="118" cy="48" r="12" fill="#A8D08D"/>`,
  }),
  yuzu: capybara({ bg: "#FBE7A1", accessory: yuzuFruit(100, 38) }),
  matcha: capybara({
    bg: "#CFE8C8",
    eyes: "open",
    accessory: `
  <path d="M100 18 l26 9 v15 c0 15 -11 24 -26 30 c-15 -6 -26 -15 -26 -30 v-15z" fill="#5E9E4B" stroke="#3F7A33" stroke-width="3"/>
  <path d="M89 42 l8 8 l15 -16" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  }),
  capyguard: capybara({
    bg: "#BFE3E0",
    accessory: yuzuFruit(100, 36, 16),
    extra: `
  <path d="M10 166 q20 -10 40 0 t40 0 t40 0 t40 0 t40 0 v40 h-200z" fill="#7FC8C2" opacity=".9"/>
  <path d="M36 150 q-6 -10 0 -20 q6 -10 0 -20" stroke="#fff" stroke-width="3" fill="none" opacity=".75" stroke-linecap="round"/>
  <path d="M164 150 q-6 -10 0 -20 q6 -10 0 -20" stroke="#fff" stroke-width="3" fill="none" opacity=".75" stroke-linecap="round"/>`,
  }),
};

for (const [name, svg] of Object.entries(avatars)) fs.writeFileSync(path.join(OUT, `${name}.svg`), svg);
fs.copyFileSync(path.join(OUT, "capyguard.svg"), path.resolve(OUT, "../favicon.svg"));
console.log("wrote", Object.keys(avatars).map((n) => `capy/${n}.svg`).join(", "));
