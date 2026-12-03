import { Controller, Get, Param } from '@nestjs/common';
import { StockCountService, type Run } from './stock-count.service.ts';

/** How far the step work of a run came; the scenarios read it after the client left. */
@Controller('runs')
export class RunsController {
  constructor(private readonly stock: StockCountService) {}

  /** The steps a run did and whether it reached its end. */
  @Get(':run')
  read(@Param('run') run: string): Run {
    return this.stock.read(run);
  }
}
