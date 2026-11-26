import { createHash } from 'node:crypto';
import type {
  BikeRecord,
  BranchRecord,
  CustomerRecord,
  OrderLineRecord,
  OrderRecord,
  ReviewRecord,
} from './types.ts';

/** The bikes of the shop: models of the Velo dictionary (`@leyyo/test-velo`). */
const BIKES: readonly BikeRecord[] = [
  {
    id: 'bike-000001',
    model: 'corvelli-rondine',
    name: 'Rondine',
    category: 'road',
    isElectric: false,
    inStock: true,
    priceCents: 249_900,
  },
  {
    id: 'bike-000002',
    model: 'skarno-birk',
    name: 'Birk',
    category: 'city',
    isElectric: false,
    inStock: false,
    priceCents: 79_900,
  },
  {
    id: 'bike-000003',
    model: 'volthra-reiger',
    name: 'Reiger',
    category: 'e-bike',
    isElectric: true,
    inStock: true,
    priceCents: 229_900,
  },
  {
    id: 'bike-000004',
    model: 'volthra-vos',
    name: 'Vos',
    category: 'e-bike',
    isElectric: true,
    inStock: false,
    priceCents: 429_900,
  },
];

/** The bike of the week on the front page. */
const FEATURED = 'bike-000003';

/**
 * The web shop of Velo in memory: bikes, customers, orders, reviews and branches. Both
 * applications of a topic extend it with their framework's `@Injectable()`, so both serve the same
 * data.
 */
export class ShopData {
  private readonly _customers = new Map<string, CustomerRecord>([
    ['zofia-wojcik', this._customer('zofia-wojcik', 'Zofia', 'Wójcik', 'Zosia')],
    ['jurgen-weissenborn', this._customer('jurgen-weissenborn', 'Jürgen', 'Weißenborn', 'Jü')],
  ]);
  private readonly _orders: OrderRecord[] = [];
  private readonly _reviews: ReviewRecord[] = [];

  /** The bikes that match the filters; a filter left out matches every bike. */
  bikes(inStock?: boolean, isElectric?: boolean): BikeRecord[] {
    return BIKES.filter(
      (b) =>
        (inStock === undefined || b.inStock === inStock) &&
        (isElectric === undefined || b.isElectric === isElectric),
    );
  }

  /** A bike by its id. */
  findBike(id: string): BikeRecord | undefined {
    return BIKES.find((b) => b.id === id);
  }

  /** The bikes of the front page. */
  featured(): BikeRecord[] {
    return BIKES.filter((b) => b.id === FEATURED);
  }

  /** A customer by its id. */
  findCustomer(id: string): CustomerRecord | undefined {
    return this._customers.get(id);
  }

  /** Signs a customer up; the id comes from the names. */
  addCustomer(customer: Omit<CustomerRecord, 'id'>): CustomerRecord {
    const id = `${customer.givenName}-${customer.familyName}`.toLowerCase();
    const record = { ...customer, id };
    this._customers.set(id, record);
    return record;
  }

  /** The hash of a password, as a sign-up keeps it. */
  hashOf(password: string): string {
    return `sha256:${createHash('sha256').update(password).digest('hex')}`;
  }

  /** Places an order; the total is the sum of the lines at the list prices. */
  addOrder(customerId: string, lines: OrderLineRecord[]): OrderRecord {
    const totalCents = lines.reduce(
      (sum, l) => sum + (this.findBike(l.bikeId)?.priceCents ?? 0) * l.quantity,
      0,
    );
    const order = {
      id: `order-${String(this._orders.length + 1)}`,
      customerId,
      lines,
      totalCents,
    };
    this._orders.push(order);
    return order;
  }

  /** Adds a review; only the shop marks a review verified, after a purchase. */
  addReview(review: Omit<ReviewRecord, 'id'>): ReviewRecord {
    const record = { ...review, id: `review-${String(this._reviews.length + 1)}` };
    this._reviews.push(record);
    return record;
  }

  /** A branch with the bikes on its floor, each pointing back to the branch. */
  findBranch(id: string): BranchRecord | undefined {
    if (id !== 'krakow') {
      return undefined;
    }
    const branch: BranchRecord = { id, city: 'Kraków', bikes: [] };
    for (const bike of BIKES.filter((b) => b.inStock)) {
      branch.bikes.push({ ...bike, branch });
    }
    return branch;
  }

  private _customer(
    id: string,
    givenName: string,
    familyName: string,
    nickname: string,
  ): CustomerRecord {
    return {
      id,
      givenName,
      familyName,
      email: `${id.replace('-', '.')}@mail.example`,
      nickname,
      passwordHash: this.hashOf(`${id}-secret`),
      isAdmin: false,
    };
  }
}
