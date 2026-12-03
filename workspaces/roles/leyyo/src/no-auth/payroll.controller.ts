import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The forgotten step: a role rule on a route nobody authenticates. */
@Controller()
export class PayrollController {
  /** The payroll: the admin only, but no `@Authenticate` in the chain. */
  @Get('/payroll')
  @HasRole('admin')
  @NoInput()
  @Output('string')
  payroll(): string {
    return 'payroll';
  }
}
