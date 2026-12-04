import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { LockIdDto } from './lock-id.dto.ts';
import { LockPatchDto } from './lock-patch.dto.ts';
import { LockDto } from './lock.dto.ts';
import type { LockRecord } from './lock.record.ts';
import { LockService } from './lock.service.ts';
import { NewLockDto } from './new-lock.dto.ts';

/** The HTTP API of the locks: `/locks`. */
@Controller({ path: '/locks' })
@Fqn(FQN)
@Public()
export class LockController {
  private readonly _locks = inject(LockService);

  /** The locks, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(LockDto))
  list(input: PageQuery): HttpList<LockRecord> {
    const rows = this._locks.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One lock. */
  @Get('/:lockId')
  @Input(LockIdDto)
  @Output(LockDto)
  @Throws(NotFoundError)
  one(input: LockIdDto): LockRecord {
    return this._locks.one(input.lockId);
  }

  /** Adds a lock. */
  @Post()
  @Input(NewLockDto)
  @Output(LockDto)
  create(input: NewLockDto): LockRecord {
    return this._locks.create(input);
  }

  /** Changes the given fields of a lock. */
  @Patch('/:lockId')
  @Input(LockPatchDto)
  @Output(LockDto)
  @Throws(NotFoundError)
  update(input: LockPatchDto): LockRecord {
    return this._locks.update(input);
  }

  /** Removes a lock. */
  @Delete('/:lockId')
  @Input(LockIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: LockIdDto): void {
    this._locks.remove(input.lockId);
  }
}
