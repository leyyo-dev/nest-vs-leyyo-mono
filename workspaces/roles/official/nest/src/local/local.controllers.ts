import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthenticationGuard } from '@nestjs/authentication';
import { AuthorizationGuard, Can } from '@nestjs/authorization';
import { ShopPolicy } from '../shop/shop.policy.ts';

/** The sales, with both guards on the controller, as `globalGuard: false` asks. */
@Controller()
@UseGuards(AuthenticationGuard, AuthorizationGuard)
export class LocalReportsController {
  /** The sales of the month: the admin only. */
  @Get('reports/sales')
  @Can(ShopPolicy, 'viewSales')
  sales(): string {
    return 'sales';
  }
}

/** A controller added later, with no guard and no decorator. */
@Controller('later')
export class LocalLaterController {
  /** The stock value of the shop. */
  @Get('stock')
  stock(): string {
    return 'stock';
  }
}
