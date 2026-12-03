/** The property of the DTO behind each column a unique key may name; `shop` alone is never taken. */
export const TAKEN_FIELDS: Readonly<Record<string, string>> = {
  email: 'email',
  phone: 'phone',
  card_no: 'cardNo',
};
