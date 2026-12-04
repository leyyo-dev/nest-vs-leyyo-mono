import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { SaddleIdDto } from './saddle-id.dto.ts';
import { SaddlePatchDto } from './saddle-patch.dto.ts';
import { SaddleDto } from './saddle.dto.ts';
import type { SaddleRecord } from './saddle.record.ts';
import { SaddleService } from './saddle.service.ts';
import { NewSaddleDto } from './new-saddle.dto.ts';

/** The HTTP API of the saddles: `/saddles`. */
@Controller({ path: '/saddles' })
@Fqn(FQN)
@Public()
export class SaddleController {
  private readonly _saddles = inject(SaddleService);

  /** The saddles, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(SaddleDto))
  list(input: PageQuery): HttpList<SaddleRecord> {
    const rows = this._saddles.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One saddle. */
  @Get('/:saddleId')
  @Input(SaddleIdDto)
  @Output(SaddleDto)
  @Throws(NotFoundError)
  one(input: SaddleIdDto): SaddleRecord {
    return this._saddles.one(input.saddleId);
  }

  /** Adds a saddle. */
  @Post()
  @Input(NewSaddleDto)
  @Output(SaddleDto)
  create(input: NewSaddleDto): SaddleRecord {
    return this._saddles.create(input);
  }

  /** Changes the given fields of a saddle. */
  @Patch('/:saddleId')
  @Input(SaddlePatchDto)
  @Output(SaddleDto)
  @Throws(NotFoundError)
  update(input: SaddlePatchDto): SaddleRecord {
    return this._saddles.update(input);
  }

  /** Removes a saddle. */
  @Delete('/:saddleId')
  @Input(SaddleIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: SaddleIdDto): void {
    this._saddles.remove(input.saddleId);
  }
}
