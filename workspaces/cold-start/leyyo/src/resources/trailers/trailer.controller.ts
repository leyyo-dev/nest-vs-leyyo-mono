import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { TrailerIdDto } from './trailer-id.dto.ts';
import { TrailerPatchDto } from './trailer-patch.dto.ts';
import { TrailerDto } from './trailer.dto.ts';
import type { TrailerRecord } from './trailer.record.ts';
import { TrailerService } from './trailer.service.ts';
import { NewTrailerDto } from './new-trailer.dto.ts';

/** The HTTP API of the trailers: `/trailers`. */
@Controller({ path: '/trailers' })
@Fqn(FQN)
@Public()
export class TrailerController {
  private readonly _trailers = inject(TrailerService);

  /** The trailers, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(TrailerDto))
  list(input: PageQuery): HttpList<TrailerRecord> {
    const rows = this._trailers.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One trailer. */
  @Get('/:trailerId')
  @Input(TrailerIdDto)
  @Output(TrailerDto)
  @Throws(NotFoundError)
  one(input: TrailerIdDto): TrailerRecord {
    return this._trailers.one(input.trailerId);
  }

  /** Adds a trailer. */
  @Post()
  @Input(NewTrailerDto)
  @Output(TrailerDto)
  create(input: NewTrailerDto): TrailerRecord {
    return this._trailers.create(input);
  }

  /** Changes the given fields of a trailer. */
  @Patch('/:trailerId')
  @Input(TrailerPatchDto)
  @Output(TrailerDto)
  @Throws(NotFoundError)
  update(input: TrailerPatchDto): TrailerRecord {
    return this._trailers.update(input);
  }

  /** Removes a trailer. */
  @Delete('/:trailerId')
  @Input(TrailerIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: TrailerIdDto): void {
    this._trailers.remove(input.trailerId);
  }
}
