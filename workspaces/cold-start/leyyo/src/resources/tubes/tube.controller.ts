import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { TubeIdDto } from './tube-id.dto.ts';
import { TubePatchDto } from './tube-patch.dto.ts';
import { TubeDto } from './tube.dto.ts';
import type { TubeRecord } from './tube.record.ts';
import { TubeService } from './tube.service.ts';
import { NewTubeDto } from './new-tube.dto.ts';

/** The HTTP API of the tubes: `/tubes`. */
@Controller({ path: '/tubes' })
@Fqn(FQN)
@Public()
export class TubeController {
  private readonly _tubes = inject(TubeService);

  /** The tubes, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(TubeDto))
  list(input: PageQuery): HttpList<TubeRecord> {
    const rows = this._tubes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One tube. */
  @Get('/:tubeId')
  @Input(TubeIdDto)
  @Output(TubeDto)
  @Throws(NotFoundError)
  one(input: TubeIdDto): TubeRecord {
    return this._tubes.one(input.tubeId);
  }

  /** Adds a tube. */
  @Post()
  @Input(NewTubeDto)
  @Output(TubeDto)
  create(input: NewTubeDto): TubeRecord {
    return this._tubes.create(input);
  }

  /** Changes the given fields of a tube. */
  @Patch('/:tubeId')
  @Input(TubePatchDto)
  @Output(TubeDto)
  @Throws(NotFoundError)
  update(input: TubePatchDto): TubeRecord {
    return this._tubes.update(input);
  }

  /** Removes a tube. */
  @Delete('/:tubeId')
  @Input(TubeIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: TubeIdDto): void {
    this._tubes.remove(input.tubeId);
  }
}
