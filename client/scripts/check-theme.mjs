import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../src");
const source = readFileSync(join(root, "index.css"), "utf8");
const palettes = { light: {}, dark: {} };
for (const match of source.matchAll(
  /(:root(?:\[data-theme="dark"\])?)\s*\{([^{}]*)\}/g,
)) {
  const palette = palettes[match[1].includes("dark") ? "dark" : "light"];
  for (const declaration of match[2].matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    assert(
      !Object.hasOwn(palette, declaration[1]),
      `Duplicate token: ${declaration[1]}`,
    );
    palette[declaration[1]] = declaration[2].trim();
  }
}
function resolve(name, palette, trail = []) {
  assert(
    !trail.includes(name),
    `Theme cycle: ${[...trail, name].join(" -> ")}`,
  );
  assert(Object.hasOwn(palette, name), `Undefined theme token: ${name}`);
  return palette[name].replace(/var\((--[\w-]+)\)/g, (_, ref) =>
    resolve(ref, palette, [...trail, name]),
  );
}
function luminance(hex) {
  assert(
    /^#[\da-f]{6}$/i.test(hex),
    `Contrast check requires an opaque RGB token: ${hex}`,
  );
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((value) => parseInt(value, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
const pairs = [
  ["--text", "--surface"],
  ["--text", "--bg"],
  ["--text", "--surface2"],
  ["--text-muted", "--surface"],
  ["--text-muted", "--bg"],
  ["--text-muted", "--surface2"],
  ["--accent", "--surface"],
  ["--accent", "--bg"],
  ["--btn-text", "--btn-primary"],
  ["--btn-text", "--btn-hover"],
  ["--btn-text", "--btn-pressed"],
  ["--color-accent-foreground", "--color-accent"],
  ["--color-accent-foreground", "--color-accent-hover"],
  ["--color-accent-foreground", "--color-accent-pressed"],
  ["--color-accent-text", "--color-accent-soft"],
  ["--on-danger", "--danger-solid"],
  ["--on-danger", "--danger-solid-hover"],
  ["--danger", "--danger-bg"],
  ["--success", "--success-bg"],
  ["--warning", "--warning-bg"],
  ["--nav-ink", "--nav-bg"],
  ["--nav-panel-text", "--nav-panel-bg"],
  ["--nav-panel-muted", "--nav-panel-bg"],
  ["--nav-white", "--nav-brand"],
  ["--media-ink", "--media-bg"],
  ["--hero-text", "--hero-bg"],
  ["--hero-muted", "--hero-bg"],
  ["--hero-action-text", "--hero-action-bg"],
  ["--nav-highlight", "--nav-bg"],
  ["--public-soft", "--nav-bg"],
  ["--editorial-ink", "--editorial-bg"],
  ["--editorial-muted", "--editorial-bg"],
  ["--color-primary", "--surface"],
  ["--tone-blue", "--tone-blue-bg"],
  ["--tone-violet", "--tone-violet-bg"],
  ["--tone-rose", "--tone-rose-bg"],
  ["--control-border", "--surface", 3],
  ["--control-border", "--bg", 3],
];
for (const theme of ["light", "dark"]) {
  const palette = {
    ...palettes.light,
    ...(theme === "dark" ? palettes.dark : {}),
  };
  for (const name of Object.keys(palette)) resolve(name, palette);
  let lowest = Infinity;
  for (const [ink, background, minimum = 4.5] of pairs) {
    const values = [
      luminance(resolve(ink, palette)),
      luminance(resolve(background, palette)),
    ].sort((a, b) => b - a);
    const ratio = (values[0] + 0.05) / (values[1] + 0.05);
    assert(
      ratio >= minimum,
      `${theme}: ${ink} on ${background} = ${ratio.toFixed(2)}:1; requires ${minimum}:1`,
    );
    if (minimum === 4.5) lowest = Math.min(lowest, ratio);
  }
  console.log(
    `${theme}: ${Object.keys(palette).length} tokens resolved without cycles; ${pairs.length} contrast pairs passed (lowest text ratio ${lowest.toFixed(2)}:1)`,
  );
}
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : entry.name.endsWith(".css")
        ? [join(dir, entry.name)]
        : [],
  );
}
const styles = files(root).map((file) => ({
  file,
  text: readFileSync(file, "utf8"),
}));
const defined = new Set(
  styles.flatMap(({ text }) =>
    [...text.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]),
  ),
);
for (const { file, text } of styles) {
  assert(!text.includes("--paint-"), `Retired palette alias in ${file}`);
  assert(
    !/^use\s+Illuminate\\/m.test(text),
    `PHP import in stylesheet ${file}`,
  );
  for (const match of text.matchAll(/var\((--[\w-]+)\s*([,)])/g))
    assert(
      defined.has(match[1]) || match[2] === ",",
      `Undefined ${match[1]} in ${file}`,
    );
}
console.log(
  `${styles.length} stylesheets checked for undefined references, retired aliases and invalid PHP imports. No browser was opened.`,
);
