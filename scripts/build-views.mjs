// Draws every view in the README except the GitHub stats: the field map, the
// project cards, the stack and the buttons. No dependencies.
//   node scripts/build-views.mjs
import { readFileSync } from "node:fs";
import { BUND, C, measure, plotRect, View, wrap } from "./lib/draw.mjs";
import { cells, inset, meshLinks, roundedPath, terraces } from "./lib/fields.mjs";

/* ---------- Content. Same words as manulasameera.dev ---------- */
const HEADLINE = "Hi, I’m Manula. I build web and mobile apps.";
const INTRO =
  "I made mPOS, a point of sale for small shops, and LoanLedger, which replaces a paper loan book. " +
  "Lately I’ve been making Android apps, including a Sinhala keyboard. I live in Kegalle, Sri Lanka.";

const NODES = [
  { name: "mPOS", sub: "Shops and minimarts", color: C.ripe, wide: [0.6, 0.12], tall: [0.25, 0.075] },
  { name: "Leave Management", sub: "Flutter and Firebase", color: C.young, wide: [0.86, 0.1], tall: [0.74, 0.1] },
  { name: "Service Feedback", sub: "Mobile government services", color: C.sprout, wide: [0.665, 0.36], tall: [0.27, 0.31] },
  { name: "LoanLedger", sub: "Live on Google Play", color: C.lotus, wide: [0.9, 0.345], tall: [0.76, 0.345] },
  { name: "Strata Files", sub: "Android file manager", color: C.lotus, wide: [0.64, 0.61], tall: [0.25, 0.55] },
  { name: "Expressive Keyboard", sub: "Sinhala and Singlish", color: C.ripe, wide: [0.88, 0.6], tall: [0.74, 0.6] },
  { name: "Smart Agriculture", sub: "ESP32 mesh network", color: C.water, wide: [0.61, 0.85], tall: [0.25, 0.79] },
  { name: "Teaching", sub: "100+ students, NVQ Level 4", color: C.young, wide: [0.86, 0.86], tall: [0.74, 0.86] },
];

const CARDS = [
  {
    file: "card-mpos",
    title: "mPOS",
    tagline: "Point of sale for single-branch retail",
    text: "For shops that have outgrown the cash drawer. Sell by piece, pack or carton and track what customers owe.",
    more: "See the details",
    color: C.ripe,
    corners: [4, 40, 4, 40],
    shot: { file: "mpos", ratio: 562 / 900, kind: "desktop" },
  },
  {
    file: "card-loan-ledger",
    title: "LoanLedger",
    tagline: "The private ledger for Sri Lankan money lenders",
    text: "Borrowers, loans, receipts and reminders in one app that works offline, in Sinhala, Tamil and English.",
    more: "See the details",
    color: C.lotus,
    corners: [40, 4, 40, 4],
    shot: { file: "loan-ledger", ratio: 723 / 340, kind: "phone" },
  },
  {
    file: "card-strata-files",
    title: "Strata Files",
    tagline: "A Material You file manager for Android",
    text: "Local storage, archives, network drives and cloud accounts. No ads, no sign-up, no tracking.",
    more: "See the project",
    color: C.lotus,
    corners: [40, 4, 40, 4],
    shot: { file: "strata-files", ratio: 737 / 340, kind: "phone" },
  },
  {
    file: "card-expressive-keyboard",
    title: "Expressive Keyboard",
    tagline: "An Android keyboard made for Sri Lanka",
    text: "My open-source fork, with Sinhala layouts, a Sinhala dictionary and optional AI that runs on the phone.",
    more: "See the project",
    color: C.ripe,
    corners: [4, 40, 4, 40],
    shot: { file: "expressive-keyboard", ratio: 542 / 640, kind: "keyboard" },
  },
];

const STACK = [
  { h: "Languages", items: ["C#", "Java", "JavaScript", "TypeScript", "Kotlin", "Dart", "PHP", "C++"], color: C.ripe },
  { h: "Backend", items: [".NET", "Laravel", "Spring Boot", "Node.js", "Firebase Functions"], color: C.young },
  { h: "Frontend", items: ["React", "Next.js", "Flutter", "Jetpack Compose", "Tailwind", "Bootstrap"], color: C.water },
  { h: "Data", items: ["MySQL", "MSSQL", "Firestore"], color: C.lotus },
  { h: "Practice", items: ["Git", "CI/CD", "Technical writing", "Teaching"], color: C.sprout },
];

const BUTTONS = [
  { file: "button-website", label: "Visit my website", fill: C.ripe, color: C.ink },
  { file: "button-email", label: "Email me", fill: C.home, color: C.homeText },
  { file: "button-linkedin", label: "LinkedIn", fill: C.water, color: C.ink },
  { file: "button-resume", label: "Resume", fill: C.lotus, color: C.ink },
];

/* ---------- Field map ---------- */
function drawField(view, key, { w, h, top = 0, home, radius, name, sub, dot, lineScale }) {
  const sites = NODES.map((node) => ({ x: node[key][0] * w, y: node[key][1] * h, weight: 0 }));
  if (home) sites.push({ x: home.x * w, y: home.y * h, weight: home.weight * w * w });
  view.add(`<g transform="translate(0 ${top})">`);
  const shapes = cells(sites, w, h).map((cell) => inset(cell, 3));
  shapes.forEach((plot, i) => {
    const node = NODES[i];
    view.path(roundedPath(plot, radius), node?.color ?? C.home);
    if (node) view.lines(terraces(plot, 12, lineScale));
    else view.lines(terraces(plot, 2, lineScale), { stroke: C.young, opacity: 0.5 });
  });
  const pins = sites.slice(0, NODES.length);
  view.add(
    `<path class="mesh" d="${meshLinks(pins)}" fill="none" stroke="${C.ink}" stroke-width="4" stroke-dasharray="0.1 11" stroke-linecap="round"/>`,
  );
  NODES.forEach((node, i) => {
    const { x, y } = pins[i];
    const label = { anchor: "middle", back: node.color, clip: view.clip(roundedPath(shapes[i], radius)) };
    view.text(node.name, x, y + dot + name * 0.98, { size: name, face: "display", ...label });
    view.text(node.sub, x, y + dot + name * 1.12 + sub * 1.1, { size: sub, face: "medium", ...label });
    view.add(`<circle cx="${x}" cy="${y}" r="${dot * 0.68}" fill="${C.paper}" stroke="${C.ink}" stroke-width="${dot * 0.64}"/>`);
  });
  view.add("</g>");
  // Data runs along the links, as it does on the site while the map is in use
  view.css =
    "@media (prefers-reduced-motion:no-preference){.mesh{animation:flow 1.1s linear infinite}}" +
    "@keyframes flow{to{stroke-dashoffset:-11.1}}";
}

function heroWide() {
  const w = 1280;
  const h = 700;
  const view = new View(w, h, `${HEADLINE} ${INTRO}`);
  drawField(view, "wide", {
    w, h, home: { x: 0.21, y: 0.5, weight: 0.075 }, radius: 34, name: 28, sub: 19.5, dot: 14, lineScale: 1,
  });
  const headline = ["Hi, I’m Manula.", "I build web and", "mobile apps."];
  const y = view.block(headline, 68, 214, 78, { size: 82, face: "display", fill: C.homeText });
  view.block(wrap(INTRO, 452, 23), 68, y + 66, 34, { size: 23, fill: C.homeText });
  view.save("hero-wide");
}

function heroTall() {
  const w = 390;
  const intro = wrap(INTRO, w - 56, 17);
  const copy = 40 + 3 * 47 + 14 + intro.length * 25 + 34;
  const field = 800;
  const view = new View(w, copy + 6 + field, `${HEADLINE} ${INTRO}`);
  view.path(plotRect(3, 3, w - 6, copy - 3, [4, 4, 40, 4]), C.home);
  const y = view.block(["Hi, I’m Manula.", "I build web and", "mobile apps."], 28, 76, 47, {
    size: 50, face: "display", fill: C.homeText,
  });
  view.block(intro, 28, y + 40, 25, { size: 17, fill: C.homeText });
  drawField(view, "tall", { w, h: field, top: copy + 6, radius: 30, name: 20.5, sub: 13.5, dot: 14, lineScale: 1 });
  view.save("hero-tall");
}

/* ---------- Project cards ---------- */
function card({ file, title, tagline, text, more, color, corners, shot }) {
  const w = 418;
  const h = 424;
  const pad = 28;
  const phone = shot.kind === "phone";
  const view = new View(w, h, `${title}. ${tagline}. ${text}`);
  const shape = plotRect(BUND / 2, BUND / 2, w - BUND, h - BUND, corners);
  view.path(shape, color);

  const copyWidth = phone ? 198 : w - pad * 2;
  const options = { size: 15.5 };
  let y = view.block(wrap(title, w - pad * 2, 34, "display"), pad, 58, 34, { size: 34, face: "display" });
  y = view.block(wrap(tagline, copyWidth, 17, "bold"), pad, y + 30, 21, { size: 17, face: "bold" });
  y = view.block(wrap(text, copyWidth, 15.5), pad, y + 28, 22, options);
  view.text(more, pad, y + 32, { size: 15.5, face: "bold" });
  view.add(`<rect x="${pad}" y="${y + 35.5}" width="${measure(more, 15.5, "bold").toFixed(1)}" height="1.5" fill="${C.ink}"/>`);

  const box = {
    phone: { x: 240, y: 126, w: 150, r: 19 },
    desktop: { x: pad, y: y + 56, w: 460, r: 9 },
    keyboard: { x: 72, y: y + 54, w: 274, r: 22 },
  }[shot.kind];
  const data = readFileSync(new URL(`./shots/${shot.file}.webp`, import.meta.url)).toString("base64");
  view.defs +=
    `<clipPath id="shot"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="900" rx="${box.r}"/></clipPath>`;
  view.add(
    `<g ${view.clip(shape)}><image clip-path="url(#shot)" x="${box.x}" y="${box.y}" width="${box.w}" height="${(box.w * shot.ratio).toFixed(1)}" href="data:image/webp;base64,${data}"/></g>`,
  );
  view.save(file);
}

/* ---------- Stack ---------- */
const stackLabel = `What I work with. ${STACK.map((s) => `${s.h}: ${s.items.join(", ")}`).join(". ")}.`;

function stackWide() {
  const w = 840;
  const h = 256;
  const pad = 18;
  const view = new View(w, h, stackLabel);
  // Each strip fits its longest word, then the spare width goes to the longer lists
  const base = STACK.map(
    (s) => Math.max(measure(s.h, 23, "display"), ...s.items.map((i) => measure(i, 15.5, "medium"))) + pad * 2,
  );
  const spare = w - BUND * STACK.length - base.reduce((a, b) => a + b, 0);
  if (spare < 0) throw new Error("The stack does not fit in one row");
  const count = STACK.reduce((sum, s) => sum + s.items.length, 0);
  let x = BUND / 2;
  STACK.forEach((s, i) => {
    const width = base[i] + (spare * s.items.length) / count;
    view.path(plotRect(x, BUND / 2, width, h - BUND, i % 2 ? [28, 4, 28, 4] : [4, 28, 4, 28]), s.color);
    view.text(s.h, x + pad, 40, { size: 23, face: "display" });
    view.block(s.items, x + pad, 68, 23.5, { size: 15.5, face: "medium" });
    x += width + BUND;
  });
  view.save("stack-wide");
}

function stackTall() {
  const w = 390;
  const pad = 22;
  const rows = STACK.map((s) => {
    // Lay the names out like tags
    const lines = [[]];
    let x = 0;
    for (const item of s.items) {
      const width = measure(item, 17, "medium");
      if (x + width > w - BUND - pad * 2) {
        lines.push([]);
        x = 0;
      }
      lines.at(-1).push([item, x]);
      x += width + 18;
    }
    return { ...s, lines, height: 66 + lines.length * 26 };
  });
  const view = new View(w, rows.reduce((sum, r) => sum + r.height + BUND, 0), stackLabel);
  let y = BUND / 2;
  rows.forEach((r, i) => {
    view.path(plotRect(BUND / 2, y, w - BUND, r.height, i % 2 ? [28, 4, 28, 4] : [4, 28, 4, 28]), r.color);
    view.text(r.h, pad, y + 38, { size: 26, face: "display" });
    r.lines.forEach((line, k) =>
      line.forEach(([item, x]) => view.text(item, pad + x, y + 67 + k * 26, { size: 17, face: "medium" })),
    );
    y += r.height + BUND;
  });
  view.save("stack-tall");
}

/* ---------- Buttons ---------- */
function button({ file, label, fill, color }) {
  const width = measure(label, 17, "bold") + 48;
  const view = new View(width, 50, label);
  view.path(plotRect(1, 1, width - 2, 48, [24, 24, 24, 6]), fill);
  view.text(label, width / 2, 31, { size: 17, face: "bold", fill: color, anchor: "middle" });
  view.save(file);
}

heroWide();
heroTall();
CARDS.forEach(card);
stackWide();
stackTall();
BUTTONS.forEach(button);
