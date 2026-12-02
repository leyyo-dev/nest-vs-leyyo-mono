'use strict';
/*
 * The timings of a busy run against a quiet one (nvl-88), from the saved JSON of both topics:
 *
 *   node workspaces/lazy/commands/busy-quiet.cjs [--busy 2026-12-02] [--quiet 2026-12-02-quiet]
 *
 * It reads `workspaces/lazy/results/lazy-<busy>.json` and `lazy-<quiet>.json`, and
 * `workspaces/lazy-curve/results/curve-<busy>.json` and `curve-<quiet>.json`, and prints, for every
 * timing of the like-with-like pairs, the median, the min–max and the p10–p90 of both sides in
 * both runs, with the verdict of `stats.cjs` ("equal" where the min–max ranges overlap; the
 * p10–p90 is shown, never used for the verdict). Modules, heap and RSS are not compared: they do
 * not depend on the load of the machine.
 */
const fs = require('node:fs');
const path = require('node:path');
const { REPO, median, percentile, compare, pctText } = require('./stats.cjs');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const read = (topic, prefix, tag) =>
  JSON.parse(
    fs.readFileSync(path.join(REPO, 'workspaces', topic, 'results', `${prefix}-${tag}.json`), 'utf8'),
  );

const sum = (values) => values.reduce((a, b) => a + b, 0);

/** `336 (300–446; 309–420)`: the median, the min–max and the p10–p90. */
function cell(values, digits) {
  const f = (v) =>
    v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (
    `${f(median(values))} (${f(Math.min(...values))}–${f(Math.max(...values))}; ` +
    `${f(percentile(values, 10))}–${f(percentile(values, 90))})`
  );
}

/** The measures of both runs: [part, pair title, measure, digits, (data, row) => values]. */
function measures() {
  const lazyPairs = [
    ['leyyo-eager', 'nest-eager', 'Eager'],
    ['leyyo', 'nest-lazy', 'Lazy: `@Lazy()` / `LazyModuleLoader`'],
    ['leyyo-units', 'nest-lazy', 'Lazy: units / `LazyModuleLoader`'],
  ];
  const lazyRow = (data, name) => data.rows.find((r) => r.row === name);
  const list = [];
  for (const bundleSuffix of ['', '-bundle']) {
    for (const [leyyo, nest, title] of lazyPairs) {
      for (const [label, key, digits] of [
        ['First 200 of `/ping`', 'startMs', 0],
        ['First `/reports`', 'reportMs', 1],
        ['Spawn to `/reports`', 'untilReportMs', 0],
      ]) {
        list.push({
          part: bundleSuffix ? 'lazy, bundled' : 'lazy',
          pair: title,
          label,
          digits,
          leyyo: (d) => lazyRow(d.lazy, leyyo + bundleSuffix)[key],
          nest: (d) => lazyRow(d.lazy, nest + bundleSuffix)[key],
        });
      }
    }
  }
  const curveRow = (data, part, name) => data.curve[part].find((r) => r.row === name);
  const areaPairs = [
    ['leyyo-eager', 'nest-eager', 'Eager'],
    ['leyyo', 'nest-lazy', 'Lazy: `@Lazy()` / `LazyModuleLoader`'],
    ['leyyo-units', 'nest-lazy', 'Lazy: units / `LazyModuleLoader`'],
    ['leyyo-isolated', 'nest-worker', 'Worker: `@Isolated()` / `worker_threads`'],
    ['leyyo-isolated', 'nest-piscina', 'Worker: `@Isolated()` / Piscina'],
  ];
  for (const [leyyo, nest, title] of areaPairs) {
    for (const [label, valuesOf] of [
      ['First 200 of `/ping`', (r) => r.startMs],
      ['Steps 1–20, sum', (r) => r.latencyMs.map(sum)],
      ['Start plus steps 1–20', (r) => r.startMs.map((s, k) => s + sum(r.latencyMs[k]))],
    ]) {
      list.push({
        part: 'step curve',
        pair: title,
        label,
        digits: 0,
        leyyo: (d) => valuesOf(curveRow(d, 'steps', leyyo)),
        nest: (d) => valuesOf(curveRow(d, 'steps', nest)),
      });
    }
  }
  const jobPairs = [
    ['leyyo-plain', 'nest-eager', 'Eager'],
    ['leyyo-records', 'nest-lazy', 'Lazy: `@Lazy()` jobs / `LazyModuleLoader`'],
    ['leyyo-lazy', 'nest-lazy', 'Lazy: `scheduler.lazy` / `LazyModuleLoader`'],
    ['leyyo-units', 'nest-lazy', 'Lazy: `lazyEntry` / `LazyModuleLoader`'],
    ['leyyo-isolated', 'nest-worker', 'Worker: `@Isolated()` / `worker_threads`'],
    ['leyyo-isolated', 'nest-piscina', 'Worker: `@Isolated()` / Piscina'],
  ];
  const jobs = ['reminders', 'payouts', 'daily-report', 'weekly-export'];
  for (const [leyyo, nest, title] of jobPairs) {
    for (const [label, digits, valuesOf] of [
      ['First 200 of `/ping`', 0, (r) => r.startMs],
      ...jobs.map((job) => [`First run of ${job}`, 1, (r) => r.firstRunMs.map((f) => f[job])]),
    ]) {
      list.push({
        part: 'jobs',
        pair: title,
        label,
        digits,
        leyyo: (d) => valuesOf(curveRow(d, 'jobs', leyyo)),
        nest: (d) => valuesOf(curveRow(d, 'jobs', nest)),
      });
    }
  }
  const isolatedPairs = [
    ['leyyo', 'nest-lazy', 'Main thread: `@Lazy()` / `LazyModuleLoader`'],
    ['leyyo-isolated', 'nest-worker', 'Worker: `@Isolated()` / `worker_threads`'],
    ['leyyo-isolated', 'nest-piscina', 'Worker: `@Isolated()` / Piscina'],
  ];
  for (const heavy of ['admin', 'reports']) {
    const heavyRow = (d, name) => d.curve.isolated[heavy].find((r) => r.row === name);
    for (const [leyyo, nest, title] of isolatedPairs) {
      for (const [label, valuesOf] of [
        ['First call', (r) => r.runs.map((x) => x.callsMs[0])],
        ['Calls 2–5', (r) => r.runs.flatMap((x) => x.callsMs.slice(1))],
      ]) {
        list.push({
          part: `heavy calls, ${heavy}`,
          pair: title,
          label,
          digits: 1,
          leyyo: (d) => valuesOf(heavyRow(d, leyyo)),
          nest: (d) => valuesOf(heavyRow(d, nest)),
        });
      }
    }
  }
  return list;
}

function main() {
  const busyTag = arg('--busy', '2026-12-02');
  const quietTag = arg('--quiet', '2026-12-02-quiet');
  const busy = { lazy: read('lazy', 'lazy', busyTag), curve: read('lazy-curve', 'curve', busyTag) };
  const quiet = {
    lazy: read('lazy', 'lazy', quietTag),
    curve: read('lazy-curve', 'curve', quietTag),
  };
  const out = [];
  let part = '';
  const changed = [];
  for (const m of measures()) {
    if (m.part !== part) {
      part = m.part;
      out.push('');
      out.push(`#### ${part}`);
      out.push('');
      out.push(
        `| Pair | Measure | ${busyTag}: Leyyo / NestJS | Verdict | ${quietTag}: Leyyo / NestJS | Verdict |`,
      );
      out.push('| --- | --- | --- | --- | --- | --- |');
    }
    const verdict = (d) => compare(m.nest(d), m.leyyo(d), m.digits);
    const before = verdict(busy);
    const after = verdict(quiet);
    out.push(
      `| ${m.pair} | ${m.label} | ${cell(m.leyyo(busy), m.digits)} / ${cell(m.nest(busy), m.digits)} | ` +
        `${pctText(before)} | ${cell(m.leyyo(quiet), m.digits)} / ${cell(m.nest(quiet), m.digits)} | ` +
        `${pctText(after)} |`,
    );
    if (before.isEqual !== after.isEqual || Math.sign(before.pct) !== Math.sign(after.pct)) {
      changed.push(`${m.part}, ${m.pair}, ${m.label}: ${pctText(before)} → ${pctText(after)}`);
    }
  }
  out.push('');
  out.push('Verdicts that changed (or whose median changed side):');
  out.push('');
  for (const line of changed.length ? changed : ['none']) out.push(`- ${line}`);
  process.stdout.write(`${out.join('\n')}\n`);
}

main();
