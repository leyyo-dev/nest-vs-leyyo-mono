import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { TireIdDto } from './tire-id.dto.ts';
import { TirePatchDto } from './tire-patch.dto.ts';
import { TireDto } from './tire.dto.ts';
import type { TireRecord } from './tire.record.ts';
import { TireService } from './tire.service.ts';
import { NewTireDto } from './new-tire.dto.ts';

/** The HTTP API of the tires: `/tires`. */
@Controller({ path: '/tires' })
@Fqn(FQN)
@Public()
export class TireController {
  private readonly _tires = inject(TireService);

  /** The tires, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(TireDto))
  list(input: PageQuery): HttpList<TireRecord> {
    const rows = this._tires.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One tire. */
  @Get('/:tireId')
  @Input(TireIdDto)
  @Output(TireDto)
  @Throws(NotFoundError)
  one(input: TireIdDto): TireRecord {
    return this._tires.one(input.tireId);
  }

  /** Adds a tire. */
  @Post()
  @Input(NewTireDto)
  @Output(TireDto)
  create(input: NewTireDto): TireRecord {
    return this._tires.create(input);
  }

  /** Changes the given fields of a tire. */
  @Patch('/:tireId')
  @Input(TirePatchDto)
  @Output(TireDto)
  @Throws(NotFoundError)
  update(input: TirePatchDto): TireRecord {
    return this._tires.update(input);
  }

  /** Removes a tire. */
  @Delete('/:tireId')
  @Input(TireIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: TireIdDto): void {
    this._tires.remove(input.tireId);
  }
}
