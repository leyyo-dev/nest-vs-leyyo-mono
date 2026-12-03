import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { CustomerStore } from '../../shop/customer-store.ts';
import type { Customer } from '../../shop/customer.ts';
import { TokenGuard } from '../../shop/token.guard.ts';
import { AdminCustomerPatchDto } from './admin-customer-patch.dto.ts';
import { ProfilePatchDto } from './profile-patch.dto.ts';
import { Roles } from '../../second-dto/roles.decorator.ts';
import { RolesGuard } from '../../second-dto/roles.guard.ts';

/** The customer profiles over HTTP: one route and DTO for a customer, one for an admin. */
@Controller()
@UseGuards(TokenGuard, RolesGuard)
export class CustomersController {
  constructor(private readonly _store: CustomerStore) {}

  /** Changes the fields a customer may change. */
  @Patch('customers/:id')
  change(@Param('id') id: string, @Body() input: ProfilePatchDto): Customer {
    return this._store.change(id, input);
  }

  /** Changes the fields an admin may change. */
  @Patch('admin/customers/:id')
  @Roles(['admin'])
  changeAsAdmin(@Param('id') id: string, @Body() input: AdminCustomerPatchDto): Customer {
    return this._store.change(id, input);
  }
}
