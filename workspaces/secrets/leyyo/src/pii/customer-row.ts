/** A customer as the store keeps it: a plain row that never went through a DTO. */
export interface CustomerRow {
  readonly id: string;
  readonly city: string;
  readonly email: string;
  readonly phone: string;
  readonly taxNo: string;
}

/** The customer the store already has. */
export const STORED_CUSTOMER: CustomerRow = {
  id: 'c-2',
  city: 'Ankara',
  email: 'grace@velo.example',
  phone: '+905550003344',
  taxNo: 'TR-5582-3301-27',
};
