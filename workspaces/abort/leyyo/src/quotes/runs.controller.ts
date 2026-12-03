import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { RunDto } from './run.dto.ts';
import { RunPathDto } from './run-path.dto.ts';
import { StockCount, type Run } from './stock-count.ts';

/** How far the step work of a run came; the scenarios read it after the client left. */
@Controller({ path: '/runs' })
@Public()
export class RunsController {
  @Inject(StockCount)
  private accessor _stock!: StockCount;

  /** The steps a run did and whether it reached its end. */
  @Get('/:run')
  @Input(RunPathDto)
  @Output(RunDto)
  read(input: RunPathDto): Run {
    return this._stock.read(input.run);
  }
}
