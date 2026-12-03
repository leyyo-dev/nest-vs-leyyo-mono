/** A customer as the scenarios send it; `email`, `phone` and `taxNo` are its personal data. */
export interface Customer {
  readonly id: string;
  readonly city: string;
  readonly email: string;
  readonly phone: string;
  readonly taxNo: string;
}

/** The customer of every request. */
export const ADA: Customer = {
  id: 'c-1',
  city: 'Izmir',
  email: 'ada@velo.example',
  phone: '+905550001122',
  taxNo: 'TR-4471-2290-18',
};

/** The second customer of the list. */
export const LINUS: Customer = {
  id: 'c-3',
  city: 'Bursa',
  email: 'linus@velo.example',
  phone: '+905550005566',
  taxNo: 'TR-6693-4412-36',
};

/** The row both applications keep in their store; it never comes in through a request. */
export const GRACE: Customer = {
  id: 'c-2',
  city: 'Ankara',
  email: 'grace@velo.example',
  phone: '+905550003344',
  taxNo: 'TR-5582-3301-27',
};

const FIELDS = ['email', 'phone', 'taxNo'] as const;

/**
 * The personal fields of the customers whose values stand in a text in clear, in the order
 * email, phone, taxNo and joined with a space: `'email phone taxNo'` when all leak, `''` when none.
 */
export const clearIn = (text: string, ...customers: readonly Customer[]): string =>
  FIELDS.filter((f) => customers.some((c) => text.includes(c[f]))).join(' ');

const walk = (
  value: unknown,
  path: string,
  values: readonly string[],
  found: Set<string>,
): void => {
  if (typeof value === 'string') {
    if (values.some((v) => value.includes(v))) {
      found.add(path);
    }
  } else if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, `${path}[]`, values, found);
    }
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      walk(item, path === '' ? key : `${path}.${key}`, values, found);
    }
  }
};

/**
 * The paths of the JSON lines of a log whose values hold personal data of the customers in clear,
 * sorted, each once; an item of a list is `[]`.
 */
export const clearPathsIn = (log: string, ...customers: readonly Customer[]): string[] => {
  const values = customers.flatMap((c) => FIELDS.map((f) => c[f]));
  const found = new Set<string>();
  for (const line of log.split('\n')) {
    if (line.startsWith('{')) {
      walk(JSON.parse(line) as unknown, '', values, found);
    }
  }
  return [...found].sort();
};
