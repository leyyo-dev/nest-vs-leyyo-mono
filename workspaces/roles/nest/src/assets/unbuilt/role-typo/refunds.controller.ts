import { Controller, Get } from '@nestjs/common';
import { Role } from '../../../shop/role.enum.ts';
import { Roles } from '../../../shop/roles.decorator.ts';

/** The refunds: the role name has a typo. */
@Controller()
export class RefundsController {
  /** The refunds: the admin only. */
  @Get('refunds')
  @Roles(Role.Admn)
  refunds(): string {
    return 'refunds';
  }
}
