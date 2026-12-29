'use strict';

// Checks what makes the comparison fair (leyyo rules prd.10.6 to prd.10.13) and writes the two
// documents built from it:
//
//   docs/reasons/<topic>.json    by row id of the Scoreboard: why the row reads as it does
//   docs/features/<topic>.json   what each side gives on the topic (`common.json`: in every topic)
//   docs/map/<area>.json         every feature of an area of Leyyo (a repository; `core-1`,
//                                `core-2`, ... are parts of one area), with what NestJS has
//   docs/feature-map.md          written: | Feature | Leyyo | NestJS | of every area
//   docs/verdicts.md             written: the rows by their fair verdict, and those that differ
//                                from the Scoreboard's `Ahead`
//
// Usage:
//   node commands/fairness.cjs            the checks; exits 1 when one fails
//   node commands/fairness.cjs --write    also writes the two documents
//
// The checks:
//   - every row of the Scoreboard has a reason, and every reason names a row;
//   - `kind` and `verdict` are known, `why` and `source` are not empty;
//   - `chosen` has `decision` and `buys`; `more-work` and `nest-work` have `buys`;
//   - `sameWork` comes with `sameWorkAhead`; a `verdict` that differs from the row's `Ahead` has
//     `verdictWhy`;
//   - `behind` and `nest-design` never read "leyyo", `design` never reads "nest";
//   - every topic with a row has a features file; its values are exists, partial, package or
//     absent, a note is required with partial and package (with absent it may say why: by decision, left to the product), and Leyyo is never `package`;
//   - every file of the map has its area, a summary and features with a group; NestJS may be
//     `unknown` there (not checked), Leyyo never.

const { existsSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const isWrite = process.argv.includes('--write');
const KINDS = new Set(['chosen', 'more-work', 'nest-work', 'default', 'behind', 'design', 'nest-design', 'same', 'unknown']);
const VERDICTS = new Set(['leyyo', 'nest', 'equal', 'none']);
const VALUES = new Set(['exists', 'partial', 'package', 'absent']);
/** The name of the file of what holds in every topic. */
const COMMON = 'common';

const errors = [];
const text = (value) => typeof value === 'string' && value.trim() !== '';

/** The cells of a table line, with `\|` kept inside a cell. */
const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());

/** The rows of the Scoreboard of the root README. */
const rowsOf = () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const start = readme.indexOf('<!-- scoreboard:start -->');
  const end = readme.indexOf('<!-- scoreboard:end -->');
  return readme
    .slice(start, end)
    .split('\n')
    .filter((line) => line.trim().startsWith('|'))
    .slice(2)
    .map(cellsOf)
    .map(([id, topic, criterion, , , , ahead, margin, figure]) => ({ id, topic, criterion, ahead, margin, figure }));
};

/** The JSON of a file of `docs/<folder>`, or `undefined` with an error when it does not parse. */
const read = (folder, name) => {
  const file = join(root, 'docs', folder, `${name}.json`);
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`docs/${folder}/${name}.json does not parse: ${e instanceof Error ? e.message : String(e)}`);
    return undefined;
  }
};

const namesOf = (folder) =>
  existsSync(join(root, 'docs', folder))
    ? readdirSync(join(root, 'docs', folder))
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -'.json'.length))
        .sort()
    : [];

const rows = rowsOf();
const topics = [...new Set(rows.map((r) => r.topic))].sort();

// The reasons.
const reasons = new Map();
for (const topic of topics) {
  const file = read('reasons', topic);
  if (file === undefined) {
    errors.push(`docs/reasons/${topic}.json is missing`);
    continue;
  }
  const ids = new Set(rows.filter((r) => r.topic === topic).map((r) => r.id));
  for (const id of Object.keys(file)) {
    if (!ids.has(id)) errors.push(`reasons/${topic}: ${id} is no row of the topic`);
  }
  for (const row of rows.filter((r) => r.topic === topic)) {
    const reason = file[row.id];
    const named = `reasons/${topic}: ${row.id}`;
    if (reason === undefined) {
      errors.push(`${named} has no reason`);
      continue;
    }
    reasons.set(row.id, reason);
    if (!KINDS.has(reason.kind)) errors.push(`${named}: kind "${reason.kind}"`);
    if (!VERDICTS.has(reason.verdict)) errors.push(`${named}: verdict "${reason.verdict}"`);
    if (!text(reason.why)) errors.push(`${named}: no why`);
    if (!text(reason.source)) errors.push(`${named}: no source`);
    if (reason.kind === 'chosen' && !text(reason.decision)) errors.push(`${named}: chosen without a decision`);
    if (['chosen', 'more-work', 'nest-work'].includes(reason.kind) && !text(reason.buys) && !text(reason.protects) && !text(reason.nestProtects)) {
      errors.push(`${named}: ${reason.kind} without buys`);
    }
    if (text(reason.sameWork) !== VERDICTS.has(reason.sameWorkAhead) || reason.sameWorkAhead === 'none') {
      errors.push(`${named}: sameWork and sameWorkAhead (leyyo, nest or equal) come together`);
    }
    if (reason.verdict !== row.ahead && !text(reason.verdictWhy)) {
      errors.push(`${named}: verdict "${reason.verdict}" against Ahead "${row.ahead}" without verdictWhy`);
    }
    if (['behind', 'nest-design'].includes(reason.kind) && reason.verdict === 'leyyo') {
      errors.push(`${named}: ${reason.kind} with the verdict leyyo`);
    }
    if (reason.kind === 'design' && reason.verdict === 'nest') errors.push(`${named}: design with the verdict nest`);
  }
}
for (const name of namesOf('reasons')) {
  if (!topics.includes(name)) errors.push(`docs/reasons/${name}.json names no topic of the Scoreboard`);
}

// The features.
const features = new Map();
for (const name of [COMMON, ...topics]) {
  const list = read('features', name);
  if (list === undefined) {
    errors.push(`docs/features/${name}.json is missing`);
    continue;
  }
  if (!Array.isArray(list) || list.length === 0) {
    errors.push(`docs/features/${name}.json is no list of features`);
    continue;
  }
  features.set(name, list);
  const seen = new Set();
  list.forEach((item, index) => {
    const named = `features/${name}: ${text(item.feature) ? item.feature.slice(0, 50) : `item ${String(index + 1)}`}`;
    if (!text(item.feature)) errors.push(`${named}: no feature`);
    if (seen.has(item.feature)) errors.push(`${named}: twice`);
    seen.add(item.feature);
    if (!text(item.source)) errors.push(`${named}: no source`);
    for (const side of ['leyyo', 'nest']) {
      const value = item[side];
      const note = item[`${side}Note`];
      if (!VALUES.has(value)) errors.push(`${named}: ${side} "${value}"`);
      if (['partial', 'package'].includes(value) && !text(note)) errors.push(`${named}: ${side} ${value} without ${side}Note`);
    }
    if (item.leyyo === 'package') errors.push(`${named}: leyyo "package" (Leyyo has no community packages)`);
    if (item.leyyo === 'absent' && item.nest === 'absent') errors.push(`${named}: absent on both sides`);
  });
}
for (const name of namesOf('features')) {
  if (name !== COMMON && !topics.includes(name)) errors.push(`docs/features/${name}.json names no topic of the Scoreboard`);
}

// The map: every feature of Leyyo, area by area.
/** The areas of the map in their order, each with the features of its files. */
const areas = new Map();
for (const name of namesOf('map').sort((x, y) => x.localeCompare(y, 'en', { numeric: true }))) {
  const file = read('map', name);
  if (file === undefined) continue;
  const named = `map/${name}`;
  if (!text(file.area)) errors.push(`${named}: no area`);
  if (!text(file.summary)) errors.push(`${named}: no summary`);
  if (!Array.isArray(file.features) || file.features.length === 0) {
    errors.push(`${named}: no features`);
    continue;
  }
  const area = areas.get(file.area) ?? { summary: file.summary, features: [] };
  areas.set(file.area, area);
  const seen = new Set(area.features.map((i) => i.feature));
  file.features.forEach((item, index) => {
    const at = `${named}: ${text(item.feature) ? item.feature.slice(0, 50) : `item ${String(index + 1)}`}`;
    for (const key of ['group', 'feature', 'source']) if (!text(item[key])) errors.push(`${at}: no ${key}`);
    if (seen.has(item.feature)) {
      errors.push(`${at}: twice in the area ${String(file.area)}`);
      return;
    }
    seen.add(item.feature);
    if (!['exists', 'partial', 'absent'].includes(item.leyyo)) errors.push(`${at}: leyyo "${item.leyyo}"`);
    if (!VALUES.has(item.nest) && item.nest !== 'unknown') errors.push(`${at}: nest "${item.nest}"`);
    if (item.leyyo === 'partial' && !text(item.leyyoNote)) errors.push(`${at}: leyyo partial without leyyoNote`);
    if (['partial', 'package'].includes(item.nest) && !text(item.nestNote)) errors.push(`${at}: nest ${item.nest} without nestNote`);
    area.features.push(item);
  });
}

/** A cell of a Markdown table. */
const cell = (value) => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const sideOf = (item, side) => (text(item[`${side}Note`]) ? `${item[side]}: ${item[`${side}Note`]}` : item[side]);
const MAP_VALUES = [...VALUES, 'unknown'];
const tally = (items, side) => MAP_VALUES.map((value) => String(items.filter((i) => i[side] === value).length)).join(' | ');

/** `docs/feature-map.md`. */
const featureMap = () => {
  const all = [...areas.values()].flatMap((a) => a.features);
  const only = (leyyo, nest) => all.filter((i) => leyyo.includes(i.leyyo) && nest.includes(i.nest)).length;
  const out = [
    '# Feature map',
    '',
    'Every feature of Leyyo, area by area, with what NestJS gives for it, and what NestJS gives that',
    'Leyyo does not (leyyo rules `prd.10.8`, `prd.10.10`, `prd.10.14`). Written by',
    '`node commands/fairness.cjs --write` from `docs/map/*.json`; never edit it by hand.',
    '',
    '- `exists`: the framework or its official packages give it; so does a library an official package',
    '  wraps (TypeORM through `@nestjs/typeorm`, Keyv through `@nestjs/cache-manager`), named in the text.',
    '- `partial`: a part of it; the text says what is there and what is missing.',
    '- `package`: only a package no official one wraps gives it; the text names it.',
    '- `absent`: nothing gives it; the developer writes it.',
    '- `unknown`: not checked yet for NestJS; no claim is made.',
    '',
    'How to read it. A row is one thing a developer gets: a decorator, an option, a check, a guard,',
    'a command. The rows follow what Leyyo has, so most of them are fine-grained parts of Leyyo, and',
    'a count of rows is no score: one row of NestJS (a query builder, relations) can weigh more than',
    'twenty of these. `absent` for NestJS says that nothing was found in the official packages',
    'installed in this repository (their types and READMEs) or in the notes a row cites; the text',
    'beside it says what a team writes instead. It was read, not run. A row that is wrong is a bug of',
    'this file: correct it in `docs/map/<area>.json`.',
    '',
    `${String(all.length)} features in ${String(areas.size)} areas.`,
    '',
    '| Side | exists | partial | package | absent | unknown |',
    '| --- | --- | --- | --- | --- | --- |',
    `| Leyyo | ${tally(all, 'leyyo')} |`,
    `| NestJS | ${tally(all, 'nest')} |`,
    '',
    `Leyyo has it and NestJS has it too: ${String(only(['exists'], ['exists']))}. Leyyo has it, NestJS a part or a community package: ${String(only(['exists'], ['partial', 'package']))}. Only Leyyo: ${String(only(['exists', 'partial'], ['absent']))}. Only NestJS, or more of it: ${String(only(['absent'], ['exists', 'partial', 'package']) + only(['partial'], ['exists']))}.`,
    '',
    '| Area | Features | Leyyo: exists, partial, package, absent, unknown | NestJS: exists, partial, package, absent, unknown |',
    '| --- | --- | --- | --- |',
    ...[...areas].map(([name, a]) => `| ${name} | ${String(a.features.length)} | ${tally(a.features, 'leyyo').replaceAll(' | ', ', ')} | ${tally(a.features, 'nest').replaceAll(' | ', ', ')} |`),
    '',
  ];
  for (const [name, area] of areas) {
    out.push(`## ${name}`, '', area.summary, '');
    const groups = [...new Set(area.features.map((i) => i.group))];
    for (const group of groups) {
      out.push(`### ${group}`, '', '| Feature | Leyyo | NestJS |', '| --- | --- | --- |');
      for (const item of area.features.filter((i) => i.group === group)) {
        out.push(`| ${cell(item.feature)} | ${cell(sideOf(item, 'leyyo'))} | ${cell(sideOf(item, 'nest'))} |`);
      }
      out.push('');
    }
  }
  return out.join('\n');
};

/** `docs/verdicts.md`. */
const verdicts = () => {
  const judged = rows.filter((r) => reasons.has(r.id)).map((r) => ({ ...r, reason: reasons.get(r.id) }));
  const count = (list, key, value) => list.filter((r) => key(r) === value).length;
  const out = [
    '# Verdicts',
    '',
    'The rows of the Scoreboard read fairly (leyyo rules `prd.10.6` to `prd.10.13`). Written by',
    '`node commands/fairness.cjs --write` from `docs/reasons/*.json`; never edit it by hand.',
    '',
    '`none`: the two sides do different work in the row (lines that buy features, a wait that',
    'protects something), so no side is ahead; the row says what the price buys.',
    '',
    '| | Leyyo ahead | NestJS ahead | equal | none |',
    '| --- | --- | --- | --- | --- |',
    `| the Scoreboard's \`Ahead\` | ${['leyyo', 'nest', 'equal'].map((v) => String(count(judged, (r) => r.ahead, v))).join(' | ')} | - |`,
    `| the fair verdict | ${['leyyo', 'nest', 'equal', 'none'].map((v) => String(count(judged, (r) => r.reason.verdict, v))).join(' | ')} |`,
    '',
    '## By kind',
    '',
    '| Kind | Rows |',
    '| --- | --- |',
    ...[...KINDS].map((kind) => `| ${kind} | ${String(count(judged, (r) => r.reason.kind, kind))} |`),
    '',
  ];
  const section = (title, intro, list) => {
    out.push(`## ${title}`, '', intro, '');
    out.push('| Row | Figure (Leyyo vs NestJS) | Kind | Why |', '| --- | --- | --- | --- |');
    for (const r of list) {
      const parts = [r.reason.why];
      if (text(r.reason.verdictWhy) && r.reason.verdict !== r.ahead) parts.push(r.reason.verdictWhy);
      if (text(r.reason.protects)) parts.push(`Leyyo guards: ${r.reason.protects}`);
      if (text(r.reason.nestProtects)) parts.push(`NestJS guards: ${r.reason.nestProtects}`);
      if (text(r.reason.dominatedBy)) parts.push(`Set by ${r.reason.dominatedBy}, not by the frameworks.`);
      if (text(r.reason.pending)) parts.push(`Being measured again: ${r.reason.pending}`);
      out.push(`| ${r.id} | ${cell(r.figure)} | ${r.reason.kind} | ${cell(parts.join(' '))} |`);
    }
    out.push('');
  };
  section(
    'Where NestJS is ahead',
    'What is left once the reasons are read: the gaps and the work list of Leyyo.',
    judged.filter((r) => r.reason.verdict === 'nest'),
  );
  section(
    'Scored for NestJS before, read otherwise now',
    'Rows whose `Ahead` is nest and whose fair verdict is not.',
    judged.filter((r) => r.ahead === 'nest' && r.reason.verdict !== 'nest'),
  );
  section(
    'Scored for Leyyo before, read otherwise now',
    'The same yardstick the other way.',
    judged.filter((r) => r.ahead === 'leyyo' && r.reason.verdict !== 'leyyo'),
  );
  section('Equal before, read otherwise now', 'Rows whose `Ahead` is equal and whose fair verdict is not.', judged.filter((r) => r.ahead === 'equal' && r.reason.verdict !== 'equal'));
  const removed = judged.filter((r) => text(r.reason.remove));
  if (removed.length > 0) {
    out.push('## Rows to remove', '', 'They count what the rules keep out of a comparison (`prd.10.2`, `prd.10.3`).', '');
    for (const r of removed) out.push(`- ${r.id}: ${r.reason.remove}`);
    out.push('');
  }
  return out.join('\n');
};

if (isWrite) {
  writeFileSync(join(root, 'docs', 'feature-map.md'), featureMap());
  writeFileSync(join(root, 'docs', 'verdicts.md'), verdicts());
}
for (const error of errors.slice(0, 200)) console.error(`fairness: ${error}`);
console.log(
  `fairness: ${String(reasons.size)} of ${String(rows.length)} rows with a reason, ${String(features.size)} of ${String(topics.length + 1)} feature files, ${String([...areas.values()].reduce((sum, a) => sum + a.features.length, 0))} features of the map in ${String(areas.size)} areas, ${String(errors.length)} errors${isWrite ? ', documents written' : ''}`,
);
process.exit(errors.length > 0 ? 1 : 0);
