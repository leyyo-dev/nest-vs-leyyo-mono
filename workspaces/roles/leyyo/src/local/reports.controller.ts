import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Authenticate, HasRole, LoadPermissions } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The staff routes of the row "per controller": the class asks for the token itself. */
@Controller()
@Authenticate()
@LoadPermissions()
export class LocalReportsController {
  /** The sales of the month: the admin only. */
  @Get('/reports/sales')
  @HasRole('admin')
  @NoInput()
  @Output('string')
  sales(): string {
    return 'sales';
  }
}
