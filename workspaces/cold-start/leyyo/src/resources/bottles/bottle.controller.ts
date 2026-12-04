import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BottleIdDto } from './bottle-id.dto.ts';
import { BottlePatchDto } from './bottle-patch.dto.ts';
import { BottleDto } from './bottle.dto.ts';
import type { BottleRecord } from './bottle.record.ts';
import { BottleService } from './bottle.service.ts';
import { NewBottleDto } from './new-bottle.dto.ts';

/** The HTTP API of the bottles: `/bottles`. */
@Controller({ path: '/bottles' })
@Fqn(FQN)
@Public()
export class BottleController {
  private readonly _bottles = inject(BottleService);

  /** The bottles, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BottleDto))
  list(input: PageQuery): HttpList<BottleRecord> {
    const rows = this._bottles.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One bottle. */
  @Get('/:bottleId')
  @Input(BottleIdDto)
  @Output(BottleDto)
  @Throws(NotFoundError)
  one(input: BottleIdDto): BottleRecord {
    return this._bottles.one(input.bottleId);
  }

  /** Adds a bottle. */
  @Post()
  @Input(NewBottleDto)
  @Output(BottleDto)
  create(input: NewBottleDto): BottleRecord {
    return this._bottles.create(input);
  }

  /** Changes the given fields of a bottle. */
  @Patch('/:bottleId')
  @Input(BottlePatchDto)
  @Output(BottleDto)
  @Throws(NotFoundError)
  update(input: BottlePatchDto): BottleRecord {
    return this._bottles.update(input);
  }

  /** Removes a bottle. */
  @Delete('/:bottleId')
  @Input(BottleIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BottleIdDto): void {
    this._bottles.remove(input.bottleId);
  }
}
