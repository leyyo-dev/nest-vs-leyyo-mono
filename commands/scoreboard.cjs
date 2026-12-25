'use strict';

// Checks the Scoreboard of the root README (nvl-1069) and reports what a reader of a row needs.
// The table is leyyo-site's; this command never writes it.
//
// Usage:
//   node commands/scoreboard.cjs            the checks; exits 1 when one fails
//   node commands/scoreboard.cjs --report   also one line per row: the date and the core version
//                                           of the topic README's last run, the row's Tested and
//                                           its NestJS row
//                                           (`-` is the row written as NestJS documents it)
//
// The checks:
//   - every row has the eleven columns; the id is unique and lowercase kebab-case;
//   - `NestJS kind` is documented, community or both, as the codes of `NestJS row` say (COMMUNITY,
//     BOTH below), and `Tested` is `YYYY-MM-DD, core X.Y.Z` or `-`;
//   - the topic is a folder of `workspaces/`;
//   - `Ahead` is leyyo, nest or equal, `Margin` is -, slight, clear or large, and `-` exactly
//     when `Ahead` is equal;
//   - every test id of the repository's own (`nvl-t...`) names a test of a topic
//     (`[nvl-t...]` in a test file, or a number of an `ids: [...]` list a suite builds its names
//     from); ids of other repositories are counted, not checked;
//   - duplicate marks: the same topic, criterion and rows (an error), or the same figure and
//     tests (a warning), on two rows;
//   - the Margin computed: a figure of two numbers of the same unit (`120 ms vs 340 ms`,
//     `12 MB vs 3 MB`) gives the margin of the README's rule; a row that says another one is
//     reported, as a warning, since a figure may name several numbers;
//   - topics with no row (a warning: a topic may score nothing on purpose).

const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const isReport = process.argv.includes('--report');
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const start = readme.indexOf('<!-- scoreboard:start -->');
const end = readme.indexOf('<!-- scoreboard:end -->');
if (start < 0 || end < start) {
  console.error('scoreboard: the markers <!-- scoreboard:start --> / :end --> are missing');
  process.exit(1);
}

const COLUMNS = ['Id', 'Topic', 'Criterion', 'Leyyo row', 'NestJS row', 'NestJS kind', 'Ahead', 'Margin', 'Figure', 'Tests', 'Tested'];
const KINDS = new Set(['documented', 'community', 'both']);
/** The NestJS rows that are community packages (a trailing `*` takes every code it starts). */
const COMMUNITY = ['nest-paginate', 'nest-tus', 'nest-pino*', 'nest-typia', 'nestia', 'nest-willsoto*', 'nest-nestjs-i18n', 'nest-cls', 'nest-audit-package', 'nest-dataui-crud', 'nest-mikroorm-filter', 'nest-axios-retry', 'nest-opossum', 'nest-typed-config', 'nest-pgboss', 'nest-piscina'];
/** NestJS rows that are a documented setup and a community package at once. */
const BOTH = new Set(['nest-equipped']);
const isCommunity = (code) => COMMUNITY.some((c) => (c.endsWith('*') ? code.startsWith(c.slice(0, -1)) : code === c));
/** The kind a NestJS row column says: documented, community, or both. */
const kindOf = (nestRow) => {
  const codes = nestRow.split(',').map((c) => c.trim()).filter((c) => c !== '' && c !== '-');
  if (codes.some((c) => BOTH.has(c))) return 'both';
  const community = codes.filter(isCommunity).length;
  return community === 0 ? 'documented' : community === codes.length ? 'community' : 'both';
};
const AHEAD = new Set(['leyyo', 'nest', 'equal']);
const MARGIN = new Set(['-', 'slight', 'clear', 'large']);

/** The cells of a table line, with `\|` kept inside a cell. */
const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());

const lines = readme.slice(start, end).split('\n').filter((line) => line.trim().startsWith('|'));
const header = cellsOf(lines[0] ?? '');
const errors = [];
const warnings = [];
if (header.join('|') !== COLUMNS.join('|')) {
  errors.push(`the header is "${header.join(' | ')}", not "${COLUMNS.join(' | ')}"`);
}
const rows = lines.slice(2).map((line, index) => ({ line: index + 1, cells: cellsOf(line) }));

// The test ids of the repository: `[nvl-t123]` in the test files of every topic.
const topics = readdirSync(join(root, 'workspaces'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const testIds = new Set();
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.test\.ts$/.test(entry.name)) {
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/\[(nvl-t\d+)\]/g)) testIds.add(match[1]);
      // A suite run for several adapters takes its ids from a list: `ids: [924, 925, ...]`.
      for (const match of text.matchAll(/\bids: \[([\d,\s]+)\]/g)) {
        for (const number of match[1].split(',')) testIds.add(`nvl-t${number.trim()}`);
      }
    }
  }
};
for (const topic of topics) walk(join(root, 'workspaces', topic));

/**
 * The margin of the README's rule for the first clause of a figure (up to a `;`) that compares two
 * numbers of one unit: `134 vs 123 MB`, `120 ms vs 340 ms`, `1.6 to 1.8 vs 3.4 to 4.4 ms` (the
 * first number of a range), `146 vs 198 and 230 ms` (the first number after `vs`). Anything else,
 * a status or a count, is a behavior the rule does not compute: undefined.
 */
const SCALE = { 'µs': 0.001, ms: 1, s: 1000, KB: 1 / 1024, MB: 1, GB: 1024 };
const NUMBER = String.raw`~?([\d][\d,]*(?:\.\d+)?)(?:\s+to\s+[\d,.]+)?`;
const UNIT = String.raw`(µs|ms|s|KB|MB|GB)`;
const PAIR = new RegExp(
  String.raw`^${NUMBER}\s*${UNIT}?\s+vs\s+${NUMBER}(?:\s+and\s+[\d,.]+)?\s*${UNIT}(?:\s|,|$)`,
);
const marginOf = (figure) => {
  const match = PAIR.exec(figure.split(';')[0].trim());
  if (match === null) return undefined;
  const unit = match[4];
  if (match[2] !== undefined && match[2] !== unit) return undefined;
  const one = Number(match[1].replace(/,/g, ''));
  const two = Number(match[3].replace(/,/g, ''));
  if (!Number.isFinite(one) || !Number.isFinite(two)) return undefined;
  const [better, worse] = one < two ? [one, two] : [two, one];
  // The README: "rounds to 0 in the unit the figure is written in (`212 µs` does not)".
  if (Math.round(better) === 0) {
    const gap = (worse - better) * SCALE[unit];
    return gap < 5 ? 'slight' : gap < 50 ? 'clear' : 'large';
  }
  const ratio = worse / better;
  return ratio < 1.5 ? 'slight' : ratio < 3 ? 'clear' : 'large';
};

const ids = new Map();
const marks = new Map();
const figures = new Map();
const scored = new Set();
let foreign = 0;
for (const { line, cells } of rows) {
  const where = `row ${String(line)}`;
  if (cells.length !== COLUMNS.length) {
    errors.push(`${where}: ${String(cells.length)} columns, not ${String(COLUMNS.length)}`);
    continue;
  }
  const [id, topic, criterion, leyyoRow, nestRow, kind, ahead, margin, figure, tests, tested] = cells;
  const named = `${where} (${id})`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) errors.push(`${named}: the id is not lowercase kebab-case`);
  if (ids.has(id)) errors.push(`${named}: the id is also row ${String(ids.get(id))}`);
  ids.set(id, line);
  if (!topics.includes(topic)) errors.push(`${named}: no topic workspaces/${topic}`);
  scored.add(topic);
  if (!KINDS.has(kind)) errors.push(`${named}: NestJS kind "${kind}" is not documented, community or both`);
  else if (kind !== kindOf(nestRow)) {
    errors.push(`${named}: NestJS kind "${kind}", but the NestJS row "${nestRow}" is ${kindOf(nestRow)}`);
  }
  if (tested !== '-' && !/^\d{4}-\d{2}-\d{2}, core \d+\.\d+\.\d+$/.test(tested)) {
    errors.push(`${named}: Tested "${tested}" is not "YYYY-MM-DD, core X.Y.Z" or -`);
  }
  if (!AHEAD.has(ahead)) errors.push(`${named}: Ahead "${ahead}" is not leyyo, nest or equal`);
  if (!MARGIN.has(margin)) errors.push(`${named}: Margin "${margin}" is not -, slight, clear or large`);
  if ((ahead === 'equal') !== (margin === '-')) {
    errors.push(`${named}: Margin "${margin}" with Ahead "${ahead}" (- exactly when equal)`);
  }
  for (const test of tests.match(/[a-z]+-t\d+/g) ?? []) {
    if (!test.startsWith('nvl-')) foreign += 1;
    else if (!testIds.has(test)) errors.push(`${named}: test ${test} is in no test file`);
  }
  const mark = `${topic}|${criterion}|${leyyoRow}|${nestRow}`;
  if (marks.has(mark)) {
    errors.push(`${named}: the same topic, criterion and rows as ${marks.get(mark)}`);
  }
  marks.set(mark, id);
  const said = `${figure}|${tests}`;
  if (figures.has(said) && tests !== '' && tests !== '-') {
    warnings.push(`${named}: the same figure and tests as ${figures.get(said)}`);
  }
  figures.set(said, id);
  const computed = marginOf(figure);
  if (computed !== undefined && ahead !== 'equal' && computed !== margin) {
    warnings.push(`${named}: Margin ${margin}, the figure gives ${computed} ("${figure}")`);
  }
}
for (const topic of topics) {
  if (topic !== 'shared' && !scored.has(topic)) warnings.push(`topic ${topic}: no row`);
}

if (isReport) {
  /** The date and core version of the topic README's "Tested" line. */
  const testedOf = (topic) => {
    const path = join(root, 'workspaces', topic, 'README.md');
    if (!existsSync(path)) return ['no README', '?'];
    const text = readFileSync(path, 'utf8');
    const date =
      /Tested[^(\n]*\((\d{4}-\d{2}-\d{2})[,;)]/.exec(text)?.[1] ??
      /^## Results \((\d{4}-\d{2}-\d{2})\)/m.exec(text)?.[1] ??
      '?';
    const core = /`?@leyyo\/core`?\s+([\d.]+)/.exec(text)?.[1] ?? '?';
    return [date, core];
  };
  for (const { cells } of rows) {
    if (cells.length !== COLUMNS.length) continue;
    const [date, core] = testedOf(cells[1]);
    console.log(`${cells[0]}\t${date}\tcore ${core}\ttested ${cells[10]}\tnest ${cells[4] === '-' ? 'as documented' : cells[4]}`);
  }
}

for (const warning of warnings) console.warn(`warning: ${warning}`);
for (const error of errors) console.error(`error: ${error}`);
console.log(
  `scoreboard: ${String(rows.length)} rows, ${String(errors.length)} errors, ${String(warnings.length)} warnings, ${String(foreign)} test ids of other repositories not checked`,
);
process.exit(errors.length === 0 ? 0 : 1);
