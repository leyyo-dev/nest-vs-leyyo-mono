import { Controller, Get } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ShopPolicy } from './shop.policy.ts';

/** The ability on the class, and another ability on one of its methods. */
@Controller('staff')
@Can(ShopPolicy, 'manageStaff')
export class StaffController {
  /** The payroll: only the ability of the class. */
  @Get('payroll')
  payroll(): string {
    return 'payroll';
  }

  /** The rota: the method names the mechanic's ability. */
  @Get('rota')
  @Can(ShopPolicy, 'editRota')
  rota(): string {
    return 'rota';
  }
}
