import { Body, Controller, ForbiddenException, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { CustomerPatchDto } from '../customer-patch.dto.ts';
import { CustomerStore } from '../../shop/customer-store.ts';
import type { Customer } from '../../shop/customer.ts';
import { TokenGuard, type CallerRequest } from '../../shop/token.guard.ts';
import { CaslAbilityFactory } from '../../casl/casl-ability.factory.ts';

/**
 * The customer profiles over HTTP, for a signed-in caller; CASL decides each field;
 * `creditCents` joined the DTO, the ability was not touched.
 */
@Controller('customers')
@UseGuards(TokenGuard)
export class CustomersController {
  constructor(
    private readonly _store: CustomerStore,
    private readonly _abilities: CaslAbilityFactory,
  ) {}

  /** Changes the fields that were sent, when the caller may update each of them. */
  @Patch(':id')
  change(
    @Param('id') id: string,
    @Body() input: CustomerPatchDto,
    @Req() request: CallerRequest,
  ): Customer {
    const ability = this._abilities.createForUser(request.user);
    const customer = this._store.customerOf(id);
    for (const [field, value] of Object.entries(input)) {
      if (value !== undefined && !ability.can('update', customer, field)) {
        throw new ForbiddenException(`Not allowed to change ${field}`);
      }
    }
    return this._store.change(id, input);
  }
}
