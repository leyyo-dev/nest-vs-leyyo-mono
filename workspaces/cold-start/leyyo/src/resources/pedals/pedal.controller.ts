import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { PedalIdDto } from './pedal-id.dto.ts';
import { PedalPatchDto } from './pedal-patch.dto.ts';
import { PedalDto } from './pedal.dto.ts';
import type { PedalRecord } from './pedal.record.ts';
import { PedalService } from './pedal.service.ts';
import { NewPedalDto } from './new-pedal.dto.ts';

/** The HTTP API of the pedals: `/pedals`. */
@Controller({ path: '/pedals' })
@Fqn(FQN)
@Public()
export class PedalController {
  private readonly _pedals = inject(PedalService);

  /** The pedals, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(PedalDto))
  list(input: PageQuery): HttpList<PedalRecord> {
    const rows = this._pedals.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One pedal. */
  @Get('/:pedalId')
  @Input(PedalIdDto)
  @Output(PedalDto)
  @Throws(NotFoundError)
  one(input: PedalIdDto): PedalRecord {
    return this._pedals.one(input.pedalId);
  }

  /** Adds a pedal. */
  @Post()
  @Input(NewPedalDto)
  @Output(PedalDto)
  create(input: NewPedalDto): PedalRecord {
    return this._pedals.create(input);
  }

  /** Changes the given fields of a pedal. */
  @Patch('/:pedalId')
  @Input(PedalPatchDto)
  @Output(PedalDto)
  @Throws(NotFoundError)
  update(input: PedalPatchDto): PedalRecord {
    return this._pedals.update(input);
  }

  /** Removes a pedal. */
  @Delete('/:pedalId')
  @Input(PedalIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: PedalIdDto): void {
    this._pedals.remove(input.pedalId);
  }
}
