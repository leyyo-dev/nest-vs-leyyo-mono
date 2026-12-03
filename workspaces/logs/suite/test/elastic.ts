import type { Line } from './runs.ts';

/** Elasticsearch (`SEARCH_ELASTIC_NODES`) and Kibana (`KIBANA_URL`) of the catalog's containers. */
export const ELASTIC = process.env['SEARCH_ELASTIC_NODES']?.split(';')[0];
export const KIBANA = process.env['KIBANA_URL'];

/** An answer of Elasticsearch or Kibana: the status and the parsed body. */
interface Answer {
  readonly status: number;
  readonly body: Record<string, unknown>;
}

const call = async (
  base: string | undefined,
  method: string,
  path: string,
  body?: string,
  type = 'application/json',
): Promise<Answer> => {
  const response = await fetch(`${base ?? ''}${path}`, {
    method,
    headers: { 'Content-Type': type, 'kbn-xsrf': 'true' },
    ...(body === undefined ? {} : { body }),
  });
  const text = await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { text };
  }
  return { status: response.status, body: parsed as Record<string, unknown> };
};

/** A request to Elasticsearch; `body` is sent as JSON. */
export const elastic = (method: string, path: string, body?: unknown): Promise<Answer> =>
  call(ELASTIC, method, path, body === undefined ? undefined : JSON.stringify(body));

/** A request to Kibana's HTTP API; `body` is sent as JSON. */
export const kibana = (method: string, path: string, body?: unknown): Promise<Answer> =>
  call(KIBANA, method, path, body === undefined ? undefined : JSON.stringify(body));

/** What the shipper did with the lines of a row. */
export interface Shipped {
  /** The lines Elasticsearch took. */
  readonly indexed: number;
  /** The lines Elasticsearch refused, with its reason. */
  readonly rejected: readonly { readonly line: Line; readonly reason: string }[];
}

interface BulkItem {
  readonly index?: {
    readonly status: number;
    readonly error?: { readonly reason?: string; readonly caused_by?: { reason?: string } };
  };
}

/**
 * The shipper of the suite, in the place of Filebeat with its JSON decoding: every JSON line goes
 * into the index as it was written, one bulk request, no field renamed, added or removed.
 */
export const ship = async (index: string, lines: readonly Line[]): Promise<Shipped> => {
  const body = lines.map((line) => `{"index":{}}\n${JSON.stringify(line)}\n`).join('');
  const answer = await call(
    ELASTIC,
    'POST',
    `/${index}/_bulk?refresh=wait_for`,
    body,
    'application/x-ndjson',
  );
  const items = (answer.body['items'] ?? []) as readonly BulkItem[];
  const rejected = items.flatMap((item, i) => {
    const line = lines[i];
    const error = item.index?.error;
    return error === undefined || line === undefined
      ? []
      : [{ line, reason: `${error.reason ?? ''} ${error.caused_by?.reason ?? ''}`.trim() }];
  });
  return { indexed: items.length - rejected.length, rejected };
};

/** What Elasticsearch knows of a field: its type and whether a filter and a table can use it. */
export interface FieldCap {
  readonly type: string;
  readonly isSearchable: boolean;
  readonly isAggregatable: boolean;
}

interface RawCap {
  readonly type: string;
  readonly searchable: boolean;
  readonly aggregatable: boolean;
}

/** The fields of an index by their names, as `_field_caps` reports them; objects are left out. */
export const fieldsOf = async (index: string): Promise<Readonly<Record<string, FieldCap>>> => {
  const answer = await elastic('GET', `/${index}/_field_caps?fields=*`);
  const fields = (answer.body['fields'] ?? {}) as Record<string, Record<string, RawCap>>;
  const out: Record<string, FieldCap> = {};
  for (const [name, types] of Object.entries(fields)) {
    const cap = Object.values(types)[0];
    if (cap !== undefined && cap.type !== 'object' && !name.startsWith('_')) {
      out[name] = {
        type: cap.type,
        isSearchable: cap.searchable,
        isAggregatable: cap.aggregatable,
      };
    }
  }
  return out;
};

interface Hits {
  readonly hits?: { readonly hits?: readonly { readonly _source: Line }[] };
}

/** The lines a query finds, at most 500, oldest first where the index has `@timestamp`. */
export const search = async (index: string, query: unknown): Promise<readonly Line[]> => {
  const answer = await elastic('POST', `/${index}/_search`, { size: 500, query });
  return ((answer.body as Hits).hits?.hits ?? []).map((hit) => hit._source);
};

/** The lines whose field has exactly the value: a term query, the filter of Kibana. */
export const termOf = (index: string, field: string, value: unknown): Promise<readonly Line[]> =>
  search(index, { term: { [field]: value } });

/** The lines with the text as a phrase in any field (`query_string` over `*`). */
export const phraseOf = (index: string, text: string): Promise<readonly Line[]> =>
  search(index, {
    query_string: { query: `"${text}"`, default_field: '*', lenient: true },
  });

/** A value of a line by its dotted path; a key with dots in it (`log.level`) is read as it is. */
export const at = (line: Line, path: string): unknown => {
  if (path in line) {
    return line[path];
  }
  let value: unknown = line;
  for (const key of path.split('.')) {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }
    value = (value as Line)[key];
  }
  return value;
};
