import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { RimIdDto } from './rim-id.dto.ts';
import { RimPatchDto } from './rim-patch.dto.ts';
import { RimDto } from './rim.dto.ts';
import type { RimRecord } from './rim.record.ts';
import { RimService } from './rim.service.ts';
import { NewRimDto } from './new-rim.dto.ts';

/** The HTTP API of the rims: `/rims`. */
@Controller({ path: '/rims' })
@Fqn(FQN)
@Public()
export class RimController {
  private readonly _rims = inject(RimService);

  /** The rims, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(RimDto))
  list(input: PageQuery): HttpList<RimRecord> {
    const rows = this._rims.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One rim. */
  @Get('/:rimId')
  @Input(RimIdDto)
  @Output(RimDto)
  @Throws(NotFoundError)
  one(input: RimIdDto): RimRecord {
    return this._rims.one(input.rimId);
  }

  /** Adds a rim. */
  @Post()
  @Input(NewRimDto)
  @Output(RimDto)
  create(input: NewRimDto): RimRecord {
    return this._rims.create(input);
  }

  /** Changes the given fields of a rim. */
  @Patch('/:rimId')
  @Input(RimPatchDto)
  @Output(RimDto)
  @Throws(NotFoundError)
  update(input: RimPatchDto): RimRecord {
    return this._rims.update(input);
  }

  /** Removes a rim. */
  @Delete('/:rimId')
  @Input(RimIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: RimIdDto): void {
    this._rims.remove(input.rimId);
  }
}
