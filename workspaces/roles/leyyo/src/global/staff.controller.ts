import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The role on the class, and another role on one of its methods. */
@Controller({ path: '/staff' })
@HasRole('admin')
export class StaffController {
  /** The payroll: only the role of the class. */
  @Get('/payroll')
  @NoInput()
  @Output('string')
  payroll(): string {
    return 'payroll';
  }

  /** The rota: the method names the mechanic. */
  @Get('/rota')
  @HasRole('mechanic')
  @NoInput()
  @Output('string')
  rota(): string {
    return 'rota';
  }
}
