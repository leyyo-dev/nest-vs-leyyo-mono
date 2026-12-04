import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { SpokeIdDto } from './spoke-id.dto.ts';
import { SpokePatchDto } from './spoke-patch.dto.ts';
import { SpokeDto } from './spoke.dto.ts';
import type { SpokeRecord } from './spoke.record.ts';
import { SpokeService } from './spoke.service.ts';
import { NewSpokeDto } from './new-spoke.dto.ts';

/** The HTTP API of the spokes: `/spokes`. */
@Controller({ path: '/spokes' })
@Fqn(FQN)
@Public()
export class SpokeController {
  private readonly _spokes = inject(SpokeService);

  /** The spokes, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(SpokeDto))
  list(input: PageQuery): HttpList<SpokeRecord> {
    const rows = this._spokes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One spoke. */
  @Get('/:spokeId')
  @Input(SpokeIdDto)
  @Output(SpokeDto)
  @Throws(NotFoundError)
  one(input: SpokeIdDto): SpokeRecord {
    return this._spokes.one(input.spokeId);
  }

  /** Adds a spoke. */
  @Post()
  @Input(NewSpokeDto)
  @Output(SpokeDto)
  create(input: NewSpokeDto): SpokeRecord {
    return this._spokes.create(input);
  }

  /** Changes the given fields of a spoke. */
  @Patch('/:spokeId')
  @Input(SpokePatchDto)
  @Output(SpokeDto)
  @Throws(NotFoundError)
  update(input: SpokePatchDto): SpokeRecord {
    return this._spokes.update(input);
  }

  /** Removes a spoke. */
  @Delete('/:spokeId')
  @Input(SpokeIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: SpokeIdDto): void {
    this._spokes.remove(input.spokeId);
  }
}
