import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Address } from './address.ts';

/** The billing addresses of the shop's customers. */
@Controller({ path: '/billing' })
@Public()
export class BillingController {
  /** Keeps a billing address and answers it. */
  @Post('/addresses')
  @Input(Address)
  @Output(Address)
  keep(input: Address): Address {
    return input;
  }
}
