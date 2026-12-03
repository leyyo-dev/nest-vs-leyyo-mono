import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { StockNoteDto, StockNoteQueryDto } from './stock-note.dto.ts';
import type { StockNote } from './stock-notes.service.ts';
import { StockService } from './stock.service.ts';

/** The stock of the shop over HTTP. */
@Controller({ path: '/stock' })
@Public()
export class StockController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** What is left of a bike, its price and the day more arrive, as texts. */
  @Get('/:sku/note')
  @Input(StockNoteQueryDto)
  @Output(StockNoteDto)
  note(input: StockNoteQueryDto): StockNote | undefined {
    return this._stock.noteOf(input.sku);
  }
}
