import { Controller, Get } from '@nestjs/common';
import { Role } from '../shop/role.enum.ts';
import { Roles } from '../shop/roles.decorator.ts';

/** A controller added later, in an app without global guards: `@UseGuards` was forgotten. */
@Controller()
export class LocalLaterController {
  /** The stock value of the shop: no decorator at all. */
  @Get('later/stock')
  stock(): string {
    return 'stock';
  }

  /** The payroll: the role is there, the guards that read it are not. */
  @Get('payroll')
  @Roles(Role.Admin)
  payroll(): string {
    return 'payroll';
  }
}
