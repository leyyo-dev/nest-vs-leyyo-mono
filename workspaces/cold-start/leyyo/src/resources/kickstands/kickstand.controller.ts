import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { KickstandIdDto } from './kickstand-id.dto.ts';
import { KickstandPatchDto } from './kickstand-patch.dto.ts';
import { KickstandDto } from './kickstand.dto.ts';
import type { KickstandRecord } from './kickstand.record.ts';
import { KickstandService } from './kickstand.service.ts';
import { NewKickstandDto } from './new-kickstand.dto.ts';

/** The HTTP API of the kickstands: `/kickstands`. */
@Controller({ path: '/kickstands' })
@Fqn(FQN)
@Public()
export class KickstandController {
  private readonly _kickstands = inject(KickstandService);

  /** The kickstands, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(KickstandDto))
  list(input: PageQuery): HttpList<KickstandRecord> {
    const rows = this._kickstands.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One kickstand. */
  @Get('/:kickstandId')
  @Input(KickstandIdDto)
  @Output(KickstandDto)
  @Throws(NotFoundError)
  one(input: KickstandIdDto): KickstandRecord {
    return this._kickstands.one(input.kickstandId);
  }

  /** Adds a kickstand. */
  @Post()
  @Input(NewKickstandDto)
  @Output(KickstandDto)
  create(input: NewKickstandDto): KickstandRecord {
    return this._kickstands.create(input);
  }

  /** Changes the given fields of a kickstand. */
  @Patch('/:kickstandId')
  @Input(KickstandPatchDto)
  @Output(KickstandDto)
  @Throws(NotFoundError)
  update(input: KickstandPatchDto): KickstandRecord {
    return this._kickstands.update(input);
  }

  /** Removes a kickstand. */
  @Delete('/:kickstandId')
  @Input(KickstandIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: KickstandIdDto): void {
    this._kickstands.remove(input.kickstandId);
  }
}
