import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ForkIdDto } from './fork-id.dto.ts';
import { ForkPatchDto } from './fork-patch.dto.ts';
import { ForkDto } from './fork.dto.ts';
import type { ForkRecord } from './fork.record.ts';
import { ForkService } from './fork.service.ts';
import { NewForkDto } from './new-fork.dto.ts';

/** The HTTP API of the forks: `/forks`. */
@Controller({ path: '/forks' })
@Fqn(FQN)
@Public()
export class ForkController {
  private readonly _forks = inject(ForkService);

  /** The forks, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(ForkDto))
  list(input: PageQuery): HttpList<ForkRecord> {
    const rows = this._forks.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One fork. */
  @Get('/:forkId')
  @Input(ForkIdDto)
  @Output(ForkDto)
  @Throws(NotFoundError)
  one(input: ForkIdDto): ForkRecord {
    return this._forks.one(input.forkId);
  }

  /** Adds a fork. */
  @Post()
  @Input(NewForkDto)
  @Output(ForkDto)
  create(input: NewForkDto): ForkRecord {
    return this._forks.create(input);
  }

  /** Changes the given fields of a fork. */
  @Patch('/:forkId')
  @Input(ForkPatchDto)
  @Output(ForkDto)
  @Throws(NotFoundError)
  update(input: ForkPatchDto): ForkRecord {
    return this._forks.update(input);
  }

  /** Removes a fork. */
  @Delete('/:forkId')
  @Input(ForkIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ForkIdDto): void {
    this._forks.remove(input.forkId);
  }
}
