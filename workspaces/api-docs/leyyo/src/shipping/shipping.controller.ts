import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Address } from './address.ts';

/** The shipping addresses of the shop's customers. */
@Controller({ path: '/shipping' })
@Public()
export class ShippingController {
  /** Keeps a shipping address and answers it. */
  @Post('/addresses')
  @Input(Address)
  @Output(Address)
  keep(input: Address): Address {
    return input;
  }
}
