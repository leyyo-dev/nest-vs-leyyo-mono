import { Body, Controller, ForbiddenException, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { CustomerPatchDto } from '../customer-patch.dto.ts';
import { CustomerStore } from '../../shop/customer-store.ts';
import type { Customer } from '../../shop/customer.ts';
import { TokenGuard, type CallerRequest } from '../../shop/token.guard.ts';

/**
 * The customer profiles over HTTP, for a signed-in caller; the handler checks `role` itself;
 * `creditCents` joined the DTO, the check was not touched.
 */
@Controller('customers')
@UseGuards(TokenGuard)
export class CustomersController {
  constructor(private readonly _store: CustomerStore) {}

  /** Changes the fields that were sent; only an admin may send `role`. */
  @Patch(':id')
  change(
    @Param('id') id: string,
    @Body() input: CustomerPatchDto,
    @Req() request: CallerRequest,
  ): Customer {
    if (input.role !== undefined && request.user.role !== 'admin') {
      throw new ForbiddenException('Only an admin may change role');
    }
    return this._store.change(id, input);
  }
}
