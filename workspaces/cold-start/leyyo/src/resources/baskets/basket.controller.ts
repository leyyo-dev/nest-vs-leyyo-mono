import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BasketIdDto } from './basket-id.dto.ts';
import { BasketPatchDto } from './basket-patch.dto.ts';
import { BasketDto } from './basket.dto.ts';
import type { BasketRecord } from './basket.record.ts';
import { BasketService } from './basket.service.ts';
import { NewBasketDto } from './new-basket.dto.ts';

/** The HTTP API of the baskets: `/baskets`. */
@Controller({ path: '/baskets' })
@Fqn(FQN)
@Public()
export class BasketController {
  private readonly _baskets = inject(BasketService);

  /** The baskets, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BasketDto))
  list(input: PageQuery): HttpList<BasketRecord> {
    const rows = this._baskets.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One basket. */
  @Get('/:basketId')
  @Input(BasketIdDto)
  @Output(BasketDto)
  @Throws(NotFoundError)
  one(input: BasketIdDto): BasketRecord {
    return this._baskets.one(input.basketId);
  }

  /** Adds a basket. */
  @Post()
  @Input(NewBasketDto)
  @Output(BasketDto)
  create(input: NewBasketDto): BasketRecord {
    return this._baskets.create(input);
  }

  /** Changes the given fields of a basket. */
  @Patch('/:basketId')
  @Input(BasketPatchDto)
  @Output(BasketDto)
  @Throws(NotFoundError)
  update(input: BasketPatchDto): BasketRecord {
    return this._baskets.update(input);
  }

  /** Removes a basket. */
  @Delete('/:basketId')
  @Input(BasketIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BasketIdDto): void {
    this._baskets.remove(input.basketId);
  }
}
