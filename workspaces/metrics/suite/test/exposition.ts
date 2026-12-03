// Reads the Prometheus text exposition format (`text/plain; version=0.0.4`) the way a scrape
// does: the `# TYPE` lines name the metric families, every other line is one sample (one series).

/** One line of a scrape: a series with its labels. */
interface Sample {
  /** The name as written, with the `_bucket`, `_sum` or `_count` of a histogram or summary. */
  readonly name: string;
  readonly labels: Readonly<Record<string, string>>;
  readonly value: number;
}

/** A metric family of a scrape. */
interface Family {
  readonly name: string;
  readonly type: string;
  readonly samples: readonly Sample[];
}

/** A scrape, by family name. */
export type Scrape = ReadonlyMap<string, Family>;

const SAMPLE = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{(.*)\})? (\S+)$/;
const LABEL = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:[^"\\]|\\.)*)"/g;

/** The family a sample belongs to: its own name, or the one its histogram suffix is cut from. */
const familyOf = (sample: string, types: ReadonlyMap<string, string>): string => {
  if (types.has(sample)) {
    return sample;
  }
  const base = sample.replace(/_(bucket|sum|count)$/, '');
  return types.has(base) ? base : sample;
};

/** Parses a scrape; a line that is neither a comment nor a sample fails the test that reads it. */
export const parseExposition = (text: string): Scrape => {
  const types = new Map<string, string>();
  const samples = new Map<string, Sample[]>();
  for (const line of text.split('\n')) {
    if (line.startsWith('# TYPE ')) {
      const [name = '', type = ''] = line.slice('# TYPE '.length).split(' ');
      types.set(name, type);
      samples.set(name, []);
    } else if (line !== '' && !line.startsWith('#')) {
      const match = SAMPLE.exec(line);
      if (match === null) {
        throw new TypeError(`not a sample line: ${line}`);
      }
      const labels: Record<string, string> = {};
      for (const [, key = '', value = ''] of (match[2] ?? '').matchAll(LABEL)) {
        labels[key] = value;
      }
      const family = familyOf(match[1] ?? '', types);
      const list = samples.get(family) ?? [];
      list.push({ name: match[1] ?? '', labels, value: Number(match[3]) });
      samples.set(family, list);
    }
  }
  return new Map(
    [...samples].map(([name, list]) => [
      name,
      { name, type: types.get(name) ?? 'untyped', samples: list },
    ]),
  );
};

/** Whether a family is one of the process metrics of the Prometheus client (`process_*`, `nodejs_*`). */
export const isRuntime = (name: string): boolean => /^(process|nodejs)_/.test(name);

/** The families of a scrape that are not the process metrics, sorted, as `name type`. */
export const ownFamilies = (scrape: Scrape): string[] =>
  [...scrape.values()]
    .filter((f) => !isRuntime(f.name))
    .map((f) => `${f.name} ${f.type}`)
    .sort();

/** Every series of the chosen families as `name{label="value",…}`, the labels sorted. */
export const seriesOf = (scrape: Scrape, pick: (name: string) => boolean): string[] =>
  [...scrape.values()]
    .filter((f) => pick(f.name))
    .flatMap((f) =>
      f.samples.map((s) => {
        const labels = Object.entries(s.labels)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, value]) => `${key}="${value}"`);
        return `${s.name}{${labels.join(',')}}`;
      }),
    )
    .sort();

/** How many series each chosen family has, by family name. */
export const seriesCounts = (
  scrape: Scrape,
  pick: (name: string) => boolean,
): Record<string, number> =>
  Object.fromEntries(
    [...scrape.values()]
      .filter((f) => pick(f.name))
      .map((f) => [f.name, f.samples.length] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  );

/** The values a label takes in a family, sorted. */
export const labelValues = (scrape: Scrape, family: string, label: string): string[] =>
  [...new Set((scrape.get(family)?.samples ?? []).map((s) => s.labels[label] ?? '(none)'))].sort();

/** The label names a family uses, sorted, without `le` and `quantile` of its buckets. */
export const labelNames = (scrape: Scrape, family: string): string[] =>
  [
    ...new Set(
      (scrape.get(family)?.samples ?? []).flatMap((s) =>
        Object.keys(s.labels).filter((l) => l !== 'le' && l !== 'quantile'),
      ),
    ),
  ].sort();

/** The value of the one sample of a family with these labels; `undefined` without it. */
export const valueOf = (
  scrape: Scrape,
  name: string,
  labels: Readonly<Record<string, string>>,
): number | undefined =>
  [...scrape.values()]
    .flatMap((f) => f.samples)
    .find((s) => s.name === name && Object.entries(labels).every(([k, v]) => s.labels[k] === v))
    ?.value;

/**
 * What breaks the Prometheus naming practice in a scrape: a counter that does not end in `_total`,
 * a histogram that is not in seconds or bytes, a name in a unit that is not a base unit, and a
 * gauge that ends in `_total` like a counter.
 */
export const namingBreaks = (scrape: Scrape): string[] =>
  [...scrape.values()]
    .flatMap((f) => [
      ...(f.type === 'counter' && !f.name.endsWith('_total') ? [`${f.name}: counter`] : []),
      ...(f.type === 'histogram' && !/_(seconds|bytes)$/.test(f.name)
        ? [`${f.name}: histogram without a base unit`]
        : []),
      ...(/_(ms|millis|milliseconds|micros|kb|mb|minutes|hours)(_|$)/.test(f.name)
        ? [`${f.name}: not a base unit`]
        : []),
      ...(f.type !== 'counter' && f.name.endsWith('_total') ? [`${f.name}: ${f.type}`] : []),
    ])
    .sort();
