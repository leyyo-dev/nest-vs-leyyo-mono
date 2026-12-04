import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { GripIdDto } from './grip-id.dto.ts';
import { GripPatchDto } from './grip-patch.dto.ts';
import { GripDto } from './grip.dto.ts';
import type { GripRecord } from './grip.record.ts';
import { GripService } from './grip.service.ts';
import { NewGripDto } from './new-grip.dto.ts';

/** The HTTP API of the grips: `/grips`. */
@Controller({ path: '/grips' })
@Fqn(FQN)
@Public()
export class GripController {
  private readonly _grips = inject(GripService);

  /** The grips, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(GripDto))
  list(input: PageQuery): HttpList<GripRecord> {
    const rows = this._grips.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One grip. */
  @Get('/:gripId')
  @Input(GripIdDto)
  @Output(GripDto)
  @Throws(NotFoundError)
  one(input: GripIdDto): GripRecord {
    return this._grips.one(input.gripId);
  }

  /** Adds a grip. */
  @Post()
  @Input(NewGripDto)
  @Output(GripDto)
  create(input: NewGripDto): GripRecord {
    return this._grips.create(input);
  }

  /** Changes the given fields of a grip. */
  @Patch('/:gripId')
  @Input(GripPatchDto)
  @Output(GripDto)
  @Throws(NotFoundError)
  update(input: GripPatchDto): GripRecord {
    return this._grips.update(input);
  }

  /** Removes a grip. */
  @Delete('/:gripId')
  @Input(GripIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: GripIdDto): void {
    this._grips.remove(input.gripId);
  }
}
