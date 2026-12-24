// Shared look of the views. Colours and shapes come from the portfolio's
// src/styles/globals.scss, where they are named after what grows in a field.
import { readFileSync, writeFileSync } from "node:fs";

const TYPE = JSON.parse(readFileSync(new URL("./type.json", import.meta.url), "utf8"));
const ASSETS = new URL("../../assets/", import.meta.url);

export const C = {
  ink: "#0c3324",
  home: "#0f4a33",
  homeText: "#f4fadf",
  paper: "#fbfef1",
  ripe: "#f5c93b",
  young: "#a9d64b",
  water: "#8fd3e0",
  lotus: "#f2afc6",
  sprout: "#d8ea8c",
};

/** Width of the raised path between two plots. */
export const BUND = 4;

const n = (v) => String(+v.toFixed(2));
const escape = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function advances(string, face) {
  const { glyphs, kern } = TYPE[face];
  let x = 0;
  const at = [...string].map((char, i, all) => {
    if (!glyphs[char]) throw new Error(`type.json has no "${char}" in ${face}`);
    if (i) x += kern[all[i - 1] + char] ?? 0;
    const start = x;
    x += glyphs[char][0];
    return [char, start];
  });
  return { at, width: x };
}

export const measure = (string, size, face = "body") => (advances(string, face).width * size) / 1000;

/** Break text into lines no wider than `width`. */
export function wrap(string, width, size, face = "body") {
  const lines = [];
  for (const word of string.split(" ")) {
    const line = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && measure(line, size, face) <= width) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}

/** Rectangle with its own radius on each corner: top left, then clockwise. */
export function plotRect(x, y, w, h, [a, b, c, d]) {
  return (
    `M${n(x + a)} ${n(y)}H${n(x + w - b)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + b)}` +
    `V${n(y + h - c)}Q${n(x + w)} ${n(y + h)} ${n(x + w - c)} ${n(y + h)}` +
    `H${n(x + d)}Q${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - d)}V${n(y + a)}Q${n(x)} ${n(y)} ${n(x + a)} ${n(y)}Z`
  );
}

/** One SVG file. The space around the plots stays clear, so it suits any page colour. */
export class View {
  constructor(width, height, label) {
    Object.assign(this, { width, height, label, body: "", defs: "", css: "", clips: 0, used: new Map() });
  }

  add(markup) {
    this.body += `${markup}\n`;
    return this;
  }

  path(d, fill) {
    return this.add(`<path d="${d}" fill="${fill}"/>`);
  }

  lines(d, { stroke = C.ink, opacity = 0.2, width = 1.6 } = {}) {
    return this.add(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="${width}" stroke-linejoin="round"/>`,
    );
  }

  /** Clip to a shape; returns the attribute that applies it. */
  clip(d) {
    const id = `c${this.clips++}`;
    this.defs += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    return `clip-path="url(#${id})"`;
  }

  /**
   * Text on a baseline. `back` paints a patch behind it, so map lines stop at
   * the words; `clip` keeps that patch inside its plot.
   */
  text(string, x, y, { size = 15, face = "body", fill = C.ink, anchor = "start", back, clip = "" } = {}) {
    const { at, width } = advances(string, face);
    const w = (width * size) / 1000;
    const left = x - (anchor === "middle" ? w / 2 : anchor === "end" ? w : 0);
    if (back) {
      const pad = size * 0.4;
      this.add(
        `<rect x="${n(left - pad)}" y="${n(y - size * 0.86)}" width="${n(w + pad * 2)}" height="${n(size * 1.16)}" rx="${n(size * 0.4)}" fill="${back}" ${clip}/>`,
      );
    }
    const uses = at
      .filter(([char]) => TYPE[face].glyphs[char][1])
      .map(([char, start]) => {
        const key = face + char;
        if (!this.used.has(key)) this.used.set(key, [`g${this.used.size}`, TYPE[face].glyphs[char][1]]);
        return `<use href="#${this.used.get(key)[0]}"${start ? ` x="${start}"` : ""}/>`;
      })
      .join("");
    return this.add(
      `<g transform="translate(${n(left)} ${n(y)}) scale(${+(size / 1000).toFixed(5)})" fill="${fill}">${uses}</g>`,
    );
  }

  /** Several lines; returns the baseline of the last one. */
  block(lines, x, y, leading, options) {
    lines.forEach((line, i) => this.text(line, x, y + i * leading, options));
    return y + (lines.length - 1) * leading;
  }

  toString() {
    const glyphs = [...this.used.values()].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join("");
    const style = this.css ? `<style>${this.css}</style>` : "";
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(this.width)} ${n(this.height)}" width="${n(this.width)}" height="${n(this.height)}" role="img" aria-label="${escape(this.label)}">\n` +
      `<defs>${glyphs}${this.defs}</defs>${style}\n${this.body}</svg>\n`
    );
  }

  save(name) {
    const svg = this.toString();
    writeFileSync(new URL(`${name}.svg`, ASSETS), svg);
    console.log(`wrote ${name}.svg (${Math.round(svg.length / 1024)} KB)`);
  }
}
