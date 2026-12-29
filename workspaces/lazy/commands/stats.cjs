'use strict';
/*
 * The shared helpers of the measuring commands of `workspaces/lazy` (nvl-9) and
 * `workspaces/lazy-curve` (nvl-68): the median and its spread, the comparison of a NestJS row with
 * a Leyyo row, and the bundle of a built entry (esbuild, one file).
 *
 * A comparison is (Nest − Leyyo) / Nest of the medians: positive when Leyyo is lower (fewer
 * modules, less heap, less time), negative when NestJS is. Its spread is the lowest and the
 * highest such value the two ranges allow ((Nest min − Leyyo max) / Nest min and
 * (Nest max − Leyyo min) / Nest max). When the min–max ranges of the two rows overlap the result is
 * "equal", whatever the medians say.
 */
const fs = require('node:fs');
const path = require('node:path');

const REPO = path.resolve(__dirname, '..', '..', '..');

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * The `p`-th percentile (0–100), linear between the two nearest ranks (the default of R, NumPy and
 * Excel's PERCENTILE.INC): with 20 runs p10 lies between the 2nd and the 3rd lowest value, p90
 * between the 18th and the 19th.
 */
function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

/** `196 ms (194–198)`, or the value alone when every run gave the same. */
function spread(values, digits, unit) {
  const f = (v) => v.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const min = Math.min(...values);
  const max = Math.max(...values);
  const text = `${f(median(values))}${unit}`;
  return f(min) === f(max) ? text : `${text} (${f(min)}–${f(max)})`;
}

/** The comparison of the runs of a NestJS row and a Leyyo row, as data. */
function compare(nest, leyyo, digits = 1) {
  const round = (v) => Number(v.toFixed(digits));
  const n = { median: median(nest), min: Math.min(...nest), max: Math.max(...nest) };
  const l = { median: median(leyyo), min: Math.min(...leyyo), max: Math.max(...leyyo) };
  const isEqual = round(n.min) <= round(l.max) && round(l.min) <= round(n.max);
  const pct = (a, b) => (a === 0 ? 0 : ((a - b) / a) * 100);
  return {
    nest: n,
    leyyo: l,
    pct: pct(n.median, l.median),
    pctLow: pct(n.min, l.max),
    pctHigh: pct(n.max, l.min),
    isEqual,
  };
}

/** `+57% (+55 to +58)`, `equal (+3%, −4 to +9)`. */
function pctText(c) {
  const f = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}`;
  const range = f(c.pctLow) === f(c.pctHigh) ? '' : `, ${f(c.pctLow)} to ${f(c.pctHigh)}`;
  return c.isEqual ? `equal (${f(c.pct)}%${range})` : `${f(c.pct)}%${range ? ` (${range.slice(2)})` : ''}`;
}

/** A Markdown row of a comparison: the measure, Leyyo, NestJS, the difference. */
function compareRow(label, nest, leyyo, digits, unit) {
  const c = compare(nest, leyyo, digits);
  return {
    line: `| ${label} | ${spread(leyyo, digits, unit)} | ${spread(nest, digits, unit)} | ${pctText(c)} |`,
    data: { label, ...c },
  };
}

/** The packages NestJS loads with a `require` in a `try` or an `import()` only when they are installed. */
const NEST_OPTIONAL = [
  '@nats-io/transport-node',
  '@nestjs/platform-socket.io',
  'amqp-connection-manager',
  'amqplib',
  'ioredis',
  'mqtt',
  '@grpc/grpc-js',
  '@grpc/proto-loader',
];

/**
 * Bundles `dist/<entry>.js` of `cwd` into one file, `dist-bundle/<entry>.mjs`: every package
 * inside, the names of the classes kept, a `require` for the CommonJS packages, the data files
 * the packages read beside themselves and `dist/assets` copied next to it. `external` lists what is left out.
 */
function bundle(cwd, entry, external = []) {
  const esbuild = require(path.join(REPO, 'node_modules', 'esbuild'));
  const out = path.join(cwd, 'dist-bundle');
  esbuild.buildSync({
    entryPoints: [path.join(cwd, 'dist', `${entry}.js`)],
    outfile: path.join(out, `${entry}.mjs`),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node26',
    keepNames: true,
    external,
    logLevel: 'error',
    banner: {
      js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
    },
  });
  const modules = path.join(REPO, 'node_modules');
  fs.copyFileSync(path.join(modules, 'unicode-properties', 'data.trie'), path.join(out, 'data.trie'));
  for (const folder of ['data', 'standard-fonts']) {
    fs.cpSync(path.join(modules, 'pdfkit', 'js', folder), path.join(out, folder), { recursive: true });
  }
  // What the build wrote for the start (the records of `leyyo extract`), as a deployment ships it.
  const assets = path.join(cwd, 'dist', 'assets');
  if (fs.existsSync(assets)) {
    fs.cpSync(assets, path.join(out, 'assets'), { recursive: true });
  }
  return `dist-bundle/${entry}.mjs`;
}

module.exports = { REPO, median, percentile, spread, compare, pctText, compareRow, bundle, NEST_OPTIONAL };
