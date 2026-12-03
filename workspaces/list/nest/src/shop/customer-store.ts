/** A customer as the shop stores it; `passwordHash` and `internalNote` never leave the shop. */
export interface CustomerRecord {
  readonly id: string;
  readonly givenName: string;
  readonly email: string;
  readonly address: { readonly city: string; readonly country: string };
  readonly points: number;
  readonly isMember: boolean;
  readonly joinedAt: string;
  readonly passwordHash: string;
  readonly internalNote: string;
}

const NAMES = ['Ada', 'Bora', 'Cem', 'Defne', 'Ece', 'Firat', 'Gul', 'Hale', 'Ilker', 'Jale'];
const CITIES = [
  { city: 'Berlin', country: 'DE' },
  { city: 'Izmir', country: 'TR' },
  { city: 'Lyon', country: 'FR' },
  { city: 'Ankara', country: 'TR' },
  { city: 'Bremen', country: 'DE' },
];
const COUNT = 25;

/**
 * The 25 customers of the shop, the same on every row of the topic: `customer-01` to
 * `customer-25`, five cities, points from 0 to 240 in steps of 10, every third one a member.
 * `passwordHash` starts with the letter of the customer's number, so a filter on it can be seen.
 */
export const customersOfShop = (): CustomerRecord[] =>
  Array.from({ length: COUNT }, (_, index) => {
    const order = index + 1;
    return {
      id: `customer-${String(order).padStart(2, '0')}`,
      givenName: `${NAMES[index % NAMES.length] ?? ''}${index < NAMES.length ? '' : ` ${String(order)}`}`,
      email: `customer${String(order)}@mail.example`,
      address: CITIES[index % CITIES.length] ?? { city: '', country: '' },
      points: ((index * 7) % COUNT) * 10,
      isMember: index % 3 === 0,
      joinedAt: `2026-${String((index % 12) + 1).padStart(2, '0')}-15T09:00:00.000Z`,
      passwordHash: `${String.fromCodePoint(97 + index)}-hash-of-customer-${String(order)}`,
      internalNote: index % 5 === 0 ? 'pays late' : 'none',
    };
  });
