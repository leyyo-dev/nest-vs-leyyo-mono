import { Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { DoneDto, type Done } from '../shop/probe.dto.ts';
import { PriceList } from './price-list.ts';

/** The price list over HTTP. */
@Controller({ path: '/price-list' })
@Public()
export class PriceListController {
  @Inject(PriceList)
  private accessor _list!: PriceList;

  /** Whether the list was warmed. */
  @Get('/')
  @NoInput()
  @Output(DoneDto)
  state(): Done {
    return { done: String(this._list.pageSize > 0) };
  }
}
