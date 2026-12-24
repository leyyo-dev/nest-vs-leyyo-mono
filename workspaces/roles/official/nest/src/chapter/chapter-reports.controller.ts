import { Controller, Get } from '@nestjs/common';
import { Role } from '../shop/role.enum.ts';
import { Roles } from './roles.decorator.ts';

/** The routes of the staff by role, as the authorization chapter writes them. */
@Controller()
export class ChapterReportsController {
  /** The sales of the month: the admin only. */
  @Get('reports/sales')
  @Roles(Role.Admin)
  sales(): string {
    return 'sales';
  }
}
