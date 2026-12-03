import { Entity, Filter, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

/**
 * A bike of one shop. The filter `tenant` is on by default: every read, update and delete of the
 * entity gets its condition, and a query without its parameter is refused.
 */
@Entity()
@Filter({
  name: 'tenant',
  cond: (args) => ({ tenant: args['tenant'] as string }),
  default: true,
})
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
