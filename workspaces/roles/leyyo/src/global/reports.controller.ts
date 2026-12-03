import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The routes of the staff, each by role. */
@Controller()
export class ReportsController {
  /** The sales of the month: the admin only. */
  @Get('/reports/sales')
  @HasRole('admin')
  @NoInput()
  @Output('string')
  sales(): string {
    return 'sales';
  }

  /** The open workshop jobs: a mechanic or the admin. */
  @Get('/workshop/jobs')
  @HasRole('mechanic', 'admin')
  @NoInput()
  @Output('string')
  jobs(): string {
    return 'jobs';
  }

  /** The refunds: the role name has a typo. */
  @Get('/refunds')
  @HasRole('admn')
  @NoInput()
  @Output('string')
  refunds(): string {
    return 'refunds';
  }
}
