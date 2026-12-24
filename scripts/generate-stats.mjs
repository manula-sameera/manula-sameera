// Generates assets/stats-wide.svg and assets/stats-tall.svg from the GitHub
// GraphQL API. No dependencies — Node >= 20. Requires GITHUB_TOKEN in env.
import { fileURLToPath } from "node:url";
import { BUND, C, measure, plotRect, View } from "./lib/draw.mjs";
import { centroid, chord, inset, proportionalCells, roundedPath, terraces, touching } from "./lib/fields.mjs";

const LOGIN = "manula-sameera";

async function fetchStats(token) {
  const query = `query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      contributionsCollection { contributionCalendar { totalContributions } }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
        totalCount
        nodes {
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name } }
          }
        }
      }
    }
  }`;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": LOGIN,
    },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const { data, errors } = await res.json();
  if (errors) throw new Error(JSON.stringify(errors));

  const user = data.user;
  const repos = user.repositories.nodes;
  const stars = repos.reduce((sum, r) => sum + r.stargazerCount, 0);

  const EXCLUDED_LANGS = new Set(["CSS", "SCSS", "HTML"]);
  const langBytes = new Map();
  for (const repo of repos) {
    for (const { size, node } of repo.languages.edges) {
      if (EXCLUDED_LANGS.has(node.name)) continue;
      langBytes.set(node.name, (langBytes.get(node.name) ?? 0) + size);
    }
  }
  const totalBytes = [...langBytes.values()].reduce((s, size) => s + size, 0);
  const languages = [...langBytes.entries()]
    .map(([name, size]) => ({
      name,
      pct: totalBytes ? (size / totalBytes) * 100 : 0,
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6);

  return {
    contributions:
      user.contributionsCollection.contributionCalendar.totalContributions,
    repoCount: user.repositories.totalCount,
    stars,
    followers: user.followers.totalCount,
    languages,
  };
}

const COLORS = [C.ripe, C.young, C.water, C.lotus, C.sprout];

/** A field of plots, each as large as its language's share of the code. */
function drawLanguages(view, languages, { x, y, w, h, name, pct }) {
  // A plot under 5% is too small for its label, so those join "Other"
  const large = languages.filter((l) => l.pct >= 5);
  const rest = 100 - large.reduce((sum, l) => sum + l.pct, 0);
  const plots = rest >= 3 ? [...large, { name: "Other", pct: rest }] : large;
  if (!plots.length) return;
  const total = plots.reduce((sum, l) => sum + l.pct, 0);
  const polygons = proportionalCells(plots.map((l) => l.pct / total), w, h);

  // Neighbours never share a colour while there is another one to pick
  const colors = [];
  polygons.forEach((polygon, i) => {
    const taken = colors.filter((_, j) => touching(polygon, polygons[j]) || touching(polygons[j], polygon));
    const uses = (c) => colors.filter((used) => used === c).length;
    const free = COLORS.filter((c) => !taken.includes(c));
    colors.push((free.length ? free : [...COLORS]).sort((a, b) => uses(a) - uses(b))[0]);
  });

  view.add(`<g transform="translate(${x} ${y})">`);
  polygons.forEach((polygon, i) => {
    const plot = inset(polygon, BUND / 2);
    if (!plot.length) return;
    view.path(roundedPath(plot, 24), colors[i]);
    view.lines(terraces(plot, 12, 0.75), { width: 1.1 });
    const cy = centroid(plot)[1];
    // Centre the label on the space at its own height, and shrink it if that is narrow
    const [left, right] = chord(plot, cy);
    const cx = (left + right) / 2;
    const k = Math.min(1, (right - left - 24) / measure(plots[i].name, name, "display"));
    const label = { anchor: "middle", back: colors[i], clip: view.clip(roundedPath(plot, 24)) };
    view.text(plots[i].name, cx, cy + 2, { size: name * k, face: "display", ...label });
    view.text(`${plots[i].pct.toFixed(1)}%`, cx, cy + 2 + pct * 1.3, { size: pct, face: "medium", ...label });
  });
  view.add("</g>");
}

export function render(stats) {
  const plural = (count, one, many) => (count === 1 ? one : many);
  const contributions = stats.contributions.toLocaleString("en-US");
  const rows = [
    [stats.repoCount, plural(stats.repoCount, "repository", "repositories")],
    [stats.stars, plural(stats.stars, "star", "stars")],
    [stats.followers, plural(stats.followers, "follower", "followers")],
  ];
  const summary =
    `${contributions} contributions in the past year. ${rows.map((r) => r.join(" ")).join(", ")}. ` +
    `Languages: ${stats.languages.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(", ")}.`;
  const light = { fill: C.homeText };

  const wide = new View(840, 340, summary);
  wide.path(plotRect(2, 2, 296, 336, [4, 4, 40, 4]), C.home);
  wide.text(contributions, 28, 84, { size: 72, face: "display", ...light });
  wide.text("contributions in the past year", 28, 114, { size: 16, ...light });
  rows.forEach(([count, name], i) => {
    const y = 196 + i * 48;
    wide.text(String(count), 28, y, { size: 40, face: "display", ...light });
    wide.text(name, 104, y, { size: 16, ...light });
  });
  drawLanguages(wide, stats.languages, { x: 300, y: 0, w: 540, h: 340, name: 23, pct: 14.5 });
  wide.save("stats-wide");

  const tall = new View(390, 652, summary);
  tall.path(plotRect(2, 2, 386, 226, [4, 4, 40, 4]), C.home);
  tall.text(contributions, 24, 80, { size: 72, face: "display", ...light });
  tall.text("contributions in the past year", 24, 110, { size: 17, ...light });
  rows.forEach(([count, name], i) => {
    const x = 24 + i * 122;
    tall.text(String(count), x, 176, { size: 40, face: "display", ...light });
    tall.text(name, x, 200, { size: 17, ...light });
  });
  drawLanguages(tall, stats.languages, { x: 0, y: 230, w: 390, h: 420, name: 24, pct: 15.5 });
  tall.save("stats-tall");
}

// Run directly, not imported
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error("GITHUB_TOKEN is not set");
    process.exit(1);
  }
  const stats = await fetchStats(token);
  render(stats);
  console.log(JSON.stringify(stats, null, 2));
}
