import { Controller, Get, NotFoundException, Param, SerializeOptions } from '@nestjs/common';
import type { CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from '../shop-store.ts';
import { customerSchema } from './schemas.ts';

/** The customers of the web shop; the answer goes through the schema of the "Serialization" page. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly _store: ShopStore) {}

  /** One customer, returned as the store keeps it; the interceptor keeps the fields of the schema. */
  @Get(':id')
  @SerializeOptions({ schema: customerSchema })
  one(@Param('id') id: string): CustomerRecord {
    const customer = this._store.findCustomer(id);
    if (customer === undefined) {
      throw new NotFoundException(`Customer ${id} not found`);
    }
    return customer;
  }
}
