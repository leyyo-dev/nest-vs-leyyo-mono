import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ShopPolicy } from './shop.policy.ts';

/** The routes of the staff, each by an ability of the shop's policy. */
@Controller()
export class ReportsController {
  /** The sales of the month: the admin only. */
  @Get('reports/sales')
  @Can(ShopPolicy, 'viewSales')
  sales(): string {
    return 'sales';
  }

  /** The open workshop jobs: a mechanic or the admin. */
  @Get('workshop/jobs')
  @Can(ShopPolicy, 'viewJobs')
  jobs(): string {
    return 'jobs';
  }

  /** The contradiction: a route that is public and asks for an ability. */
  @Get('prices')
  @Public()
  @Can(ShopPolicy, 'viewSales')
  prices(): string {
    return 'prices';
  }
}
