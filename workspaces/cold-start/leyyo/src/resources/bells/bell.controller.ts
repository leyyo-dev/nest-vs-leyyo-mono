import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BellIdDto } from './bell-id.dto.ts';
import { BellPatchDto } from './bell-patch.dto.ts';
import { BellDto } from './bell.dto.ts';
import type { BellRecord } from './bell.record.ts';
import { BellService } from './bell.service.ts';
import { NewBellDto } from './new-bell.dto.ts';

/** The HTTP API of the bells: `/bells`. */
@Controller({ path: '/bells' })
@Fqn(FQN)
@Public()
export class BellController {
  private readonly _bells = inject(BellService);

  /** The bells, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BellDto))
  list(input: PageQuery): HttpList<BellRecord> {
    const rows = this._bells.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One bell. */
  @Get('/:bellId')
  @Input(BellIdDto)
  @Output(BellDto)
  @Throws(NotFoundError)
  one(input: BellIdDto): BellRecord {
    return this._bells.one(input.bellId);
  }

  /** Adds a bell. */
  @Post()
  @Input(NewBellDto)
  @Output(BellDto)
  create(input: NewBellDto): BellRecord {
    return this._bells.create(input);
  }

  /** Changes the given fields of a bell. */
  @Patch('/:bellId')
  @Input(BellPatchDto)
  @Output(BellDto)
  @Throws(NotFoundError)
  update(input: BellPatchDto): BellRecord {
    return this._bells.update(input);
  }

  /** Removes a bell. */
  @Delete('/:bellId')
  @Input(BellIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BellIdDto): void {
    this._bells.remove(input.bellId);
  }
}
