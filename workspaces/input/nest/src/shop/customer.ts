/** A customer profile as the shop keeps it; `creditCents` is the store credit Velo gave. */
export class Customer {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  creditCents: number;
}
