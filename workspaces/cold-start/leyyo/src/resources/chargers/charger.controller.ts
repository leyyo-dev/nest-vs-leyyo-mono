import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ChargerIdDto } from './charger-id.dto.ts';
import { ChargerPatchDto } from './charger-patch.dto.ts';
import { ChargerDto } from './charger.dto.ts';
import type { ChargerRecord } from './charger.record.ts';
import { ChargerService } from './charger.service.ts';
import { NewChargerDto } from './new-charger.dto.ts';

/** The HTTP API of the chargers: `/chargers`. */
@Controller({ path: '/chargers' })
@Fqn(FQN)
@Public()
export class ChargerController {
  private readonly _chargers = inject(ChargerService);

  /** The chargers, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(ChargerDto))
  list(input: PageQuery): HttpList<ChargerRecord> {
    const rows = this._chargers.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One charger. */
  @Get('/:chargerId')
  @Input(ChargerIdDto)
  @Output(ChargerDto)
  @Throws(NotFoundError)
  one(input: ChargerIdDto): ChargerRecord {
    return this._chargers.one(input.chargerId);
  }

  /** Adds a charger. */
  @Post()
  @Input(NewChargerDto)
  @Output(ChargerDto)
  create(input: NewChargerDto): ChargerRecord {
    return this._chargers.create(input);
  }

  /** Changes the given fields of a charger. */
  @Patch('/:chargerId')
  @Input(ChargerPatchDto)
  @Output(ChargerDto)
  @Throws(NotFoundError)
  update(input: ChargerPatchDto): ChargerRecord {
    return this._chargers.update(input);
  }

  /** Removes a charger. */
  @Delete('/:chargerId')
  @Input(ChargerIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ChargerIdDto): void {
    this._chargers.remove(input.chargerId);
  }
}
