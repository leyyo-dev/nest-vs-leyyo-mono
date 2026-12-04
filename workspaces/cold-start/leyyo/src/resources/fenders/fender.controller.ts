import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { FenderIdDto } from './fender-id.dto.ts';
import { FenderPatchDto } from './fender-patch.dto.ts';
import { FenderDto } from './fender.dto.ts';
import type { FenderRecord } from './fender.record.ts';
import { FenderService } from './fender.service.ts';
import { NewFenderDto } from './new-fender.dto.ts';

/** The HTTP API of the fenders: `/fenders`. */
@Controller({ path: '/fenders' })
@Fqn(FQN)
@Public()
export class FenderController {
  private readonly _fenders = inject(FenderService);

  /** The fenders, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(FenderDto))
  list(input: PageQuery): HttpList<FenderRecord> {
    const rows = this._fenders.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One fender. */
  @Get('/:fenderId')
  @Input(FenderIdDto)
  @Output(FenderDto)
  @Throws(NotFoundError)
  one(input: FenderIdDto): FenderRecord {
    return this._fenders.one(input.fenderId);
  }

  /** Adds a fender. */
  @Post()
  @Input(NewFenderDto)
  @Output(FenderDto)
  create(input: NewFenderDto): FenderRecord {
    return this._fenders.create(input);
  }

  /** Changes the given fields of a fender. */
  @Patch('/:fenderId')
  @Input(FenderPatchDto)
  @Output(FenderDto)
  @Throws(NotFoundError)
  update(input: FenderPatchDto): FenderRecord {
    return this._fenders.update(input);
  }

  /** Removes a fender. */
  @Delete('/:fenderId')
  @Input(FenderIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: FenderIdDto): void {
    this._fenders.remove(input.fenderId);
  }
}
