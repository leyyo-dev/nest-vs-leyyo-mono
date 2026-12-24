import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { fieldLog } from '../shop/field-log.ts';

/** Counts the stock every two seconds; it only writes its line. */
@Injectable()
export class StockCountService {
  private readonly logger = new Logger(StockCountService.name);

  /** Writes the line of this count. */
  @Cron('*/2 * * * * *')
  count(): void {
    fieldLog.write(this.logger, 'stock counted', { bikes: 5 });
  }
}
