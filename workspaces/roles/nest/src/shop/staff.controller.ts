import { Controller, Get } from '@nestjs/common';
import { Role } from './role.enum.ts';
import { Roles } from './roles.decorator.ts';

/** The role on the class, and another role on one of its methods. */
@Controller('staff')
@Roles(Role.Admin)
export class StaffController {
  /** The payroll: only the role of the class. */
  @Get('payroll')
  payroll(): string {
    return 'payroll';
  }

  /** The rota: the method names the mechanic. */
  @Get('rota')
  @Roles(Role.Mechanic)
  rota(): string {
    return 'rota';
  }
}
