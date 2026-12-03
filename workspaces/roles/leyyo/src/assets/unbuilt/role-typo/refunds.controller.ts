import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Role } from './role.ts';

/** The refunds: the role name has a typo. */
@Controller()
export class RefundsController {
  /** The refunds: the admin only. */
  @Get('/refunds')
  @HasRole(Role.Admn)
  @NoInput()
  @Output('string')
  refunds(): string {
    return 'refunds';
  }
}
