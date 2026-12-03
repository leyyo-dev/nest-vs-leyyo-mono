import type { tags } from 'typia';

/** How a list was cut. */
interface Pagination {
  limit: number & tags.Type<'uint32'>;
  offset: number & tags.Type<'uint32'>;
  total: number & tags.Type<'uint32'>;
}

/** A cut of a list of any item type, as TypeScript writes it. */
export interface Page<T> {
  items: T[];
  pagination: Pagination;
}

/** A bike as the shop shows it. */
export interface Bike {
  id: string & tags.MinLength<1>;
  name: string & tags.MinLength<1>;
  gears: number & tags.Type<'uint32'> & tags.Minimum<1> & tags.Maximum<30>;
  priceCents: number & tags.Type<'uint32'>;
}

/** A customer as the shop shows it. */
export interface Customer {
  id: string & tags.MinLength<1>;
  name: string & tags.MinLength<1>;
  email: string & tags.Format<'email'>;
}

/** `POST /listings`: a used bike a customer offers. An interface, validated as it is written. */
export interface CreateBike {
  email: string & tags.Format<'email'>;
  name: string & tags.MinLength<1> & tags.MaxLength<80>;
  gears: number & tags.Type<'uint32'> & tags.Minimum<1> & tags.Maximum<30>;
  priceCents: number & tags.Type<'uint32'>;
  isElectric?: boolean;
}

/** A listing as the shop answers it. */
export interface BikeListing {
  id: string;
  name: string;
  gears: number;
  priceCents: number;
  isElectric: boolean;
}
