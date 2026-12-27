import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import './security-names.ts';

/** The refunds: the role name has a typo, and the application declares its role names. */
@Controller()
export class RefundsController {
  /** The refunds: the admin only. */
  @Get('/refunds')
  @HasRole('admn')
  @NoInput()
  @Output('string')
  refunds(): string {
    return 'refunds';
  }
}
