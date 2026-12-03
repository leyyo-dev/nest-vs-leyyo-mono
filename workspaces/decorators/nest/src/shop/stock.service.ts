import { Injectable } from '@nestjs/common';
import { Report } from '../decorators/report.decorator.ts';

/** The stock of the web shop; not audited. */
@Injectable()
export class StockService {
  /** The bikes in stock today. */
  @Report({ kind: 'daily' })
  stockLevels(): number {
    return 14;
  }
}
