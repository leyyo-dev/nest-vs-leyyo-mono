/** The type of a field a list may be filtered and sorted by. */
export type FilterFieldType = 'text' | 'number' | 'boolean';

/** The fields `POST /customers/filter` filters and sorts by, with their types. */
export const FILTER_FIELDS: Readonly<Record<string, FilterFieldType>> = {
  givenName: 'text',
  'address.city': 'text',
  'address.country': 'text',
  points: 'number',
  isMember: 'boolean',
  joinedAt: 'text',
};

/** Their names, for the validators and the document. */
export const FILTER_FIELD_NAMES = Object.keys(FILTER_FIELDS);

const COMMON_OPS = ['eq', 'not-eq', 'null', 'not-null'];
const ORDERED_OPS = ['gt', 'gte', 'lt', 'lte', 'between', 'not-between', 'in', 'not-in'];
const TEXT_OPS = ['starts', 'not-starts', 'ends', 'not-ends', 'contains', 'not-contains'];

/** The operators a field of each type takes. */
export const OPS_OF: Readonly<Record<FilterFieldType, readonly string[]>> = {
  text: [...COMMON_OPS, ...ORDERED_OPS, ...TEXT_OPS],
  number: [...COMMON_OPS, ...ORDERED_OPS],
  boolean: [...COMMON_OPS, 'true', 'false'],
};

/** Every operator, for the validators and the document. */
export const FILTER_OPS = [...COMMON_OPS, ...ORDERED_OPS, ...TEXT_OPS, 'true', 'false'];
