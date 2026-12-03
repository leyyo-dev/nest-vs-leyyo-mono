import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../shop/auth.guard.ts';
import { Role } from '../shop/role.enum.ts';
import { Roles } from '../shop/roles.decorator.ts';
import { RolesGuard } from '../shop/roles.guard.ts';

/** The staff routes of the row "per controller": the class binds both guards itself. */
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class LocalReportsController {
  /** The sales of the month: the admin only. */
  @Get('reports/sales')
  @Roles(Role.Admin)
  sales(): string {
    return 'sales';
  }
}
