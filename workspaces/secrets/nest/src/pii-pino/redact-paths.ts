/** The three personal fields of a customer. */
const FIELDS = ['email', 'phone', 'taxNo'];

/** Every field below a path. */
const below = (path: string): string[] => FIELDS.map((f) => `${path}.${f}`);

/** The paths a team lists first: the three fields by their names. */
const FIRST = FIELDS;

/**
 * The list after the team read its handlers and its first logs: the record one level down, in a
 * list, and in the body and the params of an error.
 */
const WIDE = [
  ...FIRST,
  ...below('*'),
  ...below('customers[*]'),
  'err.response.email',
  ...below('err.response.customer'),
  ...below('err.params.customer'),
];

const LISTS: Readonly<Record<string, string[]>> = { first: FIRST, wide: WIDE };

/** The list `SHOP_LOG_REDACT` names (`first`, `wide`): none without it. */
export const redactPathsOf = (list: string | undefined): string[] => LISTS[list ?? ''] ?? [];
