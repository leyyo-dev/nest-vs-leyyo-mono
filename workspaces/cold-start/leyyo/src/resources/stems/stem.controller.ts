import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { StemIdDto } from './stem-id.dto.ts';
import { StemPatchDto } from './stem-patch.dto.ts';
import { StemDto } from './stem.dto.ts';
import type { StemRecord } from './stem.record.ts';
import { StemService } from './stem.service.ts';
import { NewStemDto } from './new-stem.dto.ts';

/** The HTTP API of the stems: `/stems`. */
@Controller({ path: '/stems' })
@Fqn(FQN)
@Public()
export class StemController {
  private readonly _stems = inject(StemService);

  /** The stems, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(StemDto))
  list(input: PageQuery): HttpList<StemRecord> {
    const rows = this._stems.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One stem. */
  @Get('/:stemId')
  @Input(StemIdDto)
  @Output(StemDto)
  @Throws(NotFoundError)
  one(input: StemIdDto): StemRecord {
    return this._stems.one(input.stemId);
  }

  /** Adds a stem. */
  @Post()
  @Input(NewStemDto)
  @Output(StemDto)
  create(input: NewStemDto): StemRecord {
    return this._stems.create(input);
  }

  /** Changes the given fields of a stem. */
  @Patch('/:stemId')
  @Input(StemPatchDto)
  @Output(StemDto)
  @Throws(NotFoundError)
  update(input: StemPatchDto): StemRecord {
    return this._stems.update(input);
  }

  /** Removes a stem. */
  @Delete('/:stemId')
  @Input(StemIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: StemIdDto): void {
    this._stems.remove(input.stemId);
  }
}
