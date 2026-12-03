import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

/** A bike of one shop; `tenant` says which, and every query has to ask for it. */
@Entity()
export class Bike {
  @PrimaryKey({ type: 'string' })
  id: string;

  @Property({ type: 'string' })
  model: string;

  @Property({ type: 'integer' })
  price: number;

  @Property({ type: 'string' })
  tenant: string;
}
