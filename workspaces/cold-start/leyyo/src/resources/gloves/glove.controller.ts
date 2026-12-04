import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { GloveIdDto } from './glove-id.dto.ts';
import { GlovePatchDto } from './glove-patch.dto.ts';
import { GloveDto } from './glove.dto.ts';
import type { GloveRecord } from './glove.record.ts';
import { GloveService } from './glove.service.ts';
import { NewGloveDto } from './new-glove.dto.ts';

/** The HTTP API of the gloves: `/gloves`. */
@Controller({ path: '/gloves' })
@Fqn(FQN)
@Public()
export class GloveController {
  private readonly _gloves = inject(GloveService);

  /** The gloves, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(GloveDto))
  list(input: PageQuery): HttpList<GloveRecord> {
    const rows = this._gloves.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One glove. */
  @Get('/:gloveId')
  @Input(GloveIdDto)
  @Output(GloveDto)
  @Throws(NotFoundError)
  one(input: GloveIdDto): GloveRecord {
    return this._gloves.one(input.gloveId);
  }

  /** Adds a glove. */
  @Post()
  @Input(NewGloveDto)
  @Output(GloveDto)
  create(input: NewGloveDto): GloveRecord {
    return this._gloves.create(input);
  }

  /** Changes the given fields of a glove. */
  @Patch('/:gloveId')
  @Input(GlovePatchDto)
  @Output(GloveDto)
  @Throws(NotFoundError)
  update(input: GlovePatchDto): GloveRecord {
    return this._gloves.update(input);
  }

  /** Removes a glove. */
  @Delete('/:gloveId')
  @Input(GloveIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: GloveIdDto): void {
    this._gloves.remove(input.gloveId);
  }
}
