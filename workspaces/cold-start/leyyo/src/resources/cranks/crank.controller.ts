import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { CrankIdDto } from './crank-id.dto.ts';
import { CrankPatchDto } from './crank-patch.dto.ts';
import { CrankDto } from './crank.dto.ts';
import type { CrankRecord } from './crank.record.ts';
import { CrankService } from './crank.service.ts';
import { NewCrankDto } from './new-crank.dto.ts';

/** The HTTP API of the cranks: `/cranks`. */
@Controller({ path: '/cranks' })
@Fqn(FQN)
@Public()
export class CrankController {
  private readonly _cranks = inject(CrankService);

  /** The cranks, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(CrankDto))
  list(input: PageQuery): HttpList<CrankRecord> {
    const rows = this._cranks.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One crank. */
  @Get('/:crankId')
  @Input(CrankIdDto)
  @Output(CrankDto)
  @Throws(NotFoundError)
  one(input: CrankIdDto): CrankRecord {
    return this._cranks.one(input.crankId);
  }

  /** Adds a crank. */
  @Post()
  @Input(NewCrankDto)
  @Output(CrankDto)
  create(input: NewCrankDto): CrankRecord {
    return this._cranks.create(input);
  }

  /** Changes the given fields of a crank. */
  @Patch('/:crankId')
  @Input(CrankPatchDto)
  @Output(CrankDto)
  @Throws(NotFoundError)
  update(input: CrankPatchDto): CrankRecord {
    return this._cranks.update(input);
  }

  /** Removes a crank. */
  @Delete('/:crankId')
  @Input(CrankIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: CrankIdDto): void {
    this._cranks.remove(input.crankId);
  }
}
