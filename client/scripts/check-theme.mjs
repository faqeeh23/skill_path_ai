import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../src");
const source = readFileSync(join(root, "index.css"), "utf8");
assert.match(source, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-iteration-count:\s*1[\s\S]*transition-duration:\s*\.001ms/);
assert.match(readFileSync(join(root, "main.jsx"), "utf8"), /<MotionConfig reducedMotion="user"/);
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
function isGreen(hex) {
  const channels = hex.slice(1);
  const rgb = channels.length < 5
    ? Array.from(channels.slice(0, 3), (digit) => digit.repeat(2))
    : channels.slice(0, 6).match(/../g);
  const [red, green, blue] = rgb.map((value) => parseInt(value, 16));
  return green > red && green >= blue && green - Math.min(red, blue) >= 8;
}

function verifyBrandColors(text, file, allowSemanticTokens = false) {
  for (const [lineNumber, line] of text.split("\n").entries()) {
    if (allowSemanticTokens && /^\s*--success(?:-bg)?:/.test(line)) continue;
    if (/^\.tech-[\w-]+ \{ color: #[\da-f]{6}; \}$/i.test(line)) continue;
    for (const match of line.matchAll(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b/gi)) {
      assert(!isGreen(match[0]), `Green color outside a status or technology token in ${file}:${lineNumber + 1}`);
    }
  }
}

const pairs = [
  ["--secondary", "--surface"],
  ["--heading", "--bg"],
  ["--heading", "--surface"],
  ["--tone-violet", "--tone-violet-bg"],
  ...["info", "success", "warning", "danger"].flatMap((role) =>
    ["surface", "bg", "surface2"].map((surface) => ["--" + role, "--" + surface])),
  ["--info", "--info-bg"],
  ["--brand-logo-ink", "--nav-bg"],
  ["--brand-logo-ink", "--surface"],
  ["--highlight-ink", "--nav-bg"],
  ["--highlight-ink", "--surface"],
  ["--highlight-ink", "--highlight-surface"],
  ["--hero-progress", "--hero-bg"],
  ["--text-muted", "--surface2"],
  ["--chart-accent", "--border", 3],
  ["--chart-accent", "--surface2", 3],
  ["--brand-on-accent", "--brand-accent"],
  ["--brand-accent", "--blueprint-bg", 3],
  ["--brand-accent", "--surface", 3],
  ["--btn-text", "--btn-pressed"],
  ["--blueprint-ink", "--blueprint-bg"],
  ["--blueprint-muted", "--blueprint-bg"],
  ["--blueprint-line", "--blueprint-bg", 3],
  ["--blueprint-action", "--blueprint-bg", 3],
  ["--blueprint-action-ink", "--blueprint-action"],
  ["--blueprint-action-ink", "--blueprint-action-hover"],
  ["--step-ink", "--step-color"],
  ["--step-ink", "--step-hover"],
  ["--step-edge", "--bg", 3],
  ["--text", "--surface"],
  ["--text", "--bg"],
  ["--text", "--surface2"],
  ["--text-muted", "--surface"],
  ["--text-muted", "--bg"],
  ["--text-muted", "--surface2"],
  ["--accent", "--surface"],
  ["--accent", "--bg"],
  ["--project-ink", "--project-wash"],
  ["--project-ink", "--surface"],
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
  ["--control-border", "--surface", 3],
  ["--control-border", "--bg", 3],
];
for (const theme of ["light", "dark"]) {
  const palette = {
    ...palettes.light,
    ...(theme === "dark" ? palettes.dark : {}),
  };
  for (const name of Object.keys(palette)) resolve(name, palette);
  const dark = theme === "dark";
  const expected = {
    "--navy-blue": "#222735",
    "--yellow": "#647BFF",
    "--bg": dark ? "#151821" : "#F5F7FE",
    "--surface": dark ? "#2D303D" : "#FFFFFF",
    "--nav-bg": dark ? "#2D303D" : "#FFFFFF",
    "--secondary": dark ? "#BEC5D6" : "#586176",
    "--border": dark ? "#414655" : "#D2DAEB",
    "--heading": dark ? "#FFFFFF" : "#222735",
    "--btn-primary": dark ? "#647BFF" : "#222735",
    "--btn-text": dark ? "#10131C" : "#FFFFFF",
  };
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(resolve(name, palette).toUpperCase(), value, theme + " " + name);
  }
  const inks = ["info", "success", "warning", "danger", "accent"].map(
    (role) => resolve("--" + role, palette).toUpperCase(),
  );
  assert.equal(new Set(inks).size, inks.length, "Semantic inks must stay distinct");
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
  const rounded = /\bborder(?:-[a-z]+)*-radius\s*:(?!\s*0\s*[;}])/;
  if (file === join(root, "features/student/StudentSurfaces.css")) {
    for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!rounded.test(body)) continue;
      // Each exception must stay under the student shell, including selector lists.
      const scoped = selector.trim().replace(/:not\([^()]*\)/g, "");
      assert.match(scoped, /^\.student-workspace\s+(?::where\([^()]+\)|\.[\w-]+)(?:::(?:before|after))?$/, file);
    }
  } else if (file === join(root, "styles/CorbelWorkspace.css")) {
    // The explicitly selected Corbel design permits rounded controls/cards for
    // the authenticated workspace only. Public routes and other styles keep
    // the original shape contract.
    const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!rounded.test(body)) continue;
      const scoped = selector.trim();
      assert.match(scoped, /^\.corbel-shell(?:\.[\w-]+)*\s+(?::where\([^()]+\)|\.[\w-]+(?:\.[\w-]+)*)$/, file);
    }
  } else if (file === join(root, "styles/CorbelDesign.css")) {
    // Corbel geometry now intentionally covers both route shells and named modal portals.
    const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!rounded.test(body)) continue;
      assert.match(selector.trim(), /^(?::is\(\.corbel-site,\.corbel-shell\)|\.corbel-site|\.corbel-shell|body\s+(?::is\(\.workspaceDialog|\.sp-nav-dialog\.sn-drawer))\s*/, file);
      assert.match(body, /border(?:-[a-z]+)*-radius:\s*var\(--corbel-(?:card|control|large|pill)-radius\)/, file);
    }
  } else {
    assert.doesNotMatch(text, rounded, file);
  }
  verifyBrandColors(text, file, file === join(root, "index.css"));
  assert.doesNotMatch(text, /(?:\.sp-sidebar\b|\.sp-topbar\b|layer\(compatibility\))/, file);
  assert.doesNotMatch(text, /(?:\.technology-logo|\.sp-tech-mark)[^{]*\{[^}]*\bfilter\s*:/, file);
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
const favicon = join(root, "../public/brand-mark.svg");
verifyBrandColors(readFileSync(favicon, "utf8"), favicon);

console.log(
  `${styles.length} stylesheets checked for palette usage, undefined references, retired aliases and invalid PHP imports. Favicon palette verified.`,
);
