import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { CustomerPatchDto } from '../shop/customer-patch.dto.ts';
import { CustomerStore } from '../shop/customer-store.ts';
import type { Customer } from '../shop/customer.ts';
import { TokenGuard } from '../shop/token.guard.ts';

/** The customer profiles over HTTP, for a signed-in caller. */
@Controller('customers')
@UseGuards(TokenGuard)
export class CustomersController {
  constructor(private readonly _store: CustomerStore) {}

  /** Changes the fields that were sent. */
  @Patch(':id')
  change(@Param('id') id: string, @Body() input: CustomerPatchDto): Customer {
    return this._store.change(id, input);
  }
}
