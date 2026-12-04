import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { PannierIdDto } from './pannier-id.dto.ts';
import { PannierPatchDto } from './pannier-patch.dto.ts';
import { PannierDto } from './pannier.dto.ts';
import type { PannierRecord } from './pannier.record.ts';
import { PannierService } from './pannier.service.ts';
import { NewPannierDto } from './new-pannier.dto.ts';

/** The HTTP API of the panniers: `/panniers`. */
@Controller({ path: '/panniers' })
@Fqn(FQN)
@Public()
export class PannierController {
  private readonly _panniers = inject(PannierService);

  /** The panniers, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(PannierDto))
  list(input: PageQuery): HttpList<PannierRecord> {
    const rows = this._panniers.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One pannier. */
  @Get('/:pannierId')
  @Input(PannierIdDto)
  @Output(PannierDto)
  @Throws(NotFoundError)
  one(input: PannierIdDto): PannierRecord {
    return this._panniers.one(input.pannierId);
  }

  /** Adds a pannier. */
  @Post()
  @Input(NewPannierDto)
  @Output(PannierDto)
  create(input: NewPannierDto): PannierRecord {
    return this._panniers.create(input);
  }

  /** Changes the given fields of a pannier. */
  @Patch('/:pannierId')
  @Input(PannierPatchDto)
  @Output(PannierDto)
  @Throws(NotFoundError)
  update(input: PannierPatchDto): PannierRecord {
    return this._panniers.update(input);
  }

  /** Removes a pannier. */
  @Delete('/:pannierId')
  @Input(PannierIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: PannierIdDto): void {
    this._panniers.remove(input.pannierId);
  }
}
