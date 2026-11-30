// writes public/icons/<set>/<name>.svg plus a small public/icons/index.json the editor searches
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const OUTPUT_DIR = path.join(frontendRoot, "public", "icons");
const ICONIFY_DEFAULT_SIZE = 16;

const ICONIFY_SETS = [
  { id: "logos", label: "Tech logos", pkg: "@iconify-json/logos" },
  { id: "devicon", label: "Devicon", pkg: "@iconify-json/devicon" },
  { id: "simple-icons", label: "Brands", pkg: "@iconify-json/simple-icons" },
];
const AWS_SET = { id: "aws", label: "AWS", pkg: "aws-icons" };

const humanize = (name) =>
  name
    .replace(/[-_]+/g, " ")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();

const HEX_COLOR = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const GREY_TOLERANCE = 24;

const hexToRgb = (hex) => {
  const full =
    hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
  return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16));
};

// grey, black or white only (or no colour at all, which draws black); dark mode inverts these, so they stay svg
const NAMED_COLOUR = /(?:fill|stroke|stop-color)\s*[=:]\s*"?([a-z]+)/gi;
const NEUTRAL_NAMES = new Set([
  "black",
  "white",
  "gray",
  "grey",
  "silver",
  "none",
  "transparent",
  "url",
  "currentcolor",
]);

const isMonochrome = (svg) => {
  const names = [...svg.matchAll(NAMED_COLOUR)].map((match) =>
    match[1].toLowerCase(),
  );
  if (names.some((name) => !NEUTRAL_NAMES.has(name))) return false;
  if (/currentColor/i.test(svg)) return true;
  const colours = [...svg.matchAll(HEX_COLOR)].map((match) =>
    hexToRgb(match[1]),
  );
  return colours.every(
    (rgb) => Math.max(...rgb) - Math.min(...rgb) <= GREY_TOLERANCE,
  );
};

const iconifySvg = (icon, collection) => {
  const width = icon.width ?? collection.width ?? ICONIFY_DEFAULT_SIZE;
  const height = icon.height ?? collection.height ?? ICONIFY_DEFAULT_SIZE;
  const left = icon.left ?? collection.left ?? 0;
  const top = icon.top ?? collection.top ?? 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" width="${width}" height="${height}">${icon.body}</svg>`;
};

const writeIcon = async (setId, name, svg) => {
  await fs.writeFile(path.join(OUTPUT_DIR, setId, `${name}.svg`), svg);
};

// aliases repeat other icons, often flipped, so only real ones are listed
const buildIconifySet = async (set) => {
  const collection = JSON.parse(
    await fs.readFile(require.resolve(`${set.pkg}/icons.json`), "utf8"),
  );
  await fs.mkdir(path.join(OUTPUT_DIR, set.id), { recursive: true });
  const entries = [];
  for (const [name, icon] of Object.entries(collection.icons)) {
    if (icon.hidden) continue;
    const svg = iconifySvg(icon, collection);
    await writeIcon(set.id, name, svg);
    entries.push([set.id, name, humanize(name), isMonochrome(svg) ? 1 : 0]);
  }
  return entries;
};

const listSvgFiles = async (dir) => {
  const found = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await listSvgFiles(full)));
    else if (entry.name.endsWith(".svg")) found.push(full);
  }
  return found;
};

const buildAwsSet = async () => {
  const iconsDir = path.join(
    path.dirname(require.resolve(`${AWS_SET.pkg}/package.json`)),
    "icons",
  );
  await fs.mkdir(path.join(OUTPUT_DIR, AWS_SET.id), { recursive: true });
  const entries = [];
  const seen = new Set();
  for (const file of (await listSvgFiles(iconsDir)).sort()) {
    const name = path.basename(file, ".svg");
    if (seen.has(name)) continue;
    seen.add(name);
    const svg = await fs.readFile(file, "utf8");
    await fs.writeFile(path.join(OUTPUT_DIR, AWS_SET.id, `${name}.svg`), svg);
    entries.push([AWS_SET.id, name, humanize(name), isMonochrome(svg) ? 1 : 0]);
  }
  return entries;
};

const main = async () => {
  await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const sets = [ICONIFY_SETS[0], AWS_SET, ...ICONIFY_SETS.slice(1)];
  const icons = [];
  for (const set of sets) {
    icons.push(
      ...(set === AWS_SET ? await buildAwsSet() : await buildIconifySet(set)),
    );
  }
  const index = {
    sets: sets.map(({ id, label }) => ({ id, label })),
    icons,
  };
  await fs.writeFile(
    path.join(OUTPUT_DIR, "index.json"),
    JSON.stringify(index),
  );
  console.log(`[icon-catalog] ${icons.length} icons in ${sets.length} sets`);
};

main().catch((error) => {
  console.error("[icon-catalog] failed:", error);
  process.exit(1);
});
