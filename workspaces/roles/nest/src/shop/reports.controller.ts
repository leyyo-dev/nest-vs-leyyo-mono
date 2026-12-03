import { Controller, Get } from '@nestjs/common';
import { Public } from './public.decorator.ts';
import { Role } from './role.enum.ts';
import { Roles } from './roles.decorator.ts';

/** The routes of the staff, each by role. */
@Controller()
export class ReportsController {
  /** The sales of the month: the admin only. */
  @Get('reports/sales')
  @Roles(Role.Admin)
  sales(): string {
    return 'sales';
  }

  /** The open workshop jobs: a mechanic or the admin. */
  @Get('workshop/jobs')
  @Roles(Role.Mechanic, Role.Admin)
  jobs(): string {
    return 'jobs';
  }

  /** The contradiction: a route that is public and asks for a role. */
  @Get('prices')
  @Public()
  @Roles(Role.Admin)
  prices(): string {
    return 'prices';
  }
}
