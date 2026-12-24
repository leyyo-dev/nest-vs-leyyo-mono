import { Controller, Get } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ShopPolicy } from '../../../shop/shop.policy.ts';

/** The refunds: the ability name has a typo. */
@Controller()
export class RefundsController {
  /** The refunds: the admin only. */
  @Get('refunds')
  @Can(ShopPolicy, 'viewSalse')
  refunds(): string {
    return 'refunds';
  }
}
