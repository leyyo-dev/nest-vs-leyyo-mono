import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BatteryIdDto } from './battery-id.dto.ts';
import { BatteryPatchDto } from './battery-patch.dto.ts';
import { BatteryDto } from './battery.dto.ts';
import type { BatteryRecord } from './battery.record.ts';
import { BatteryService } from './battery.service.ts';
import { NewBatteryDto } from './new-battery.dto.ts';

/** The HTTP API of the batteries: `/batteries`. */
@Controller({ path: '/batteries' })
@Fqn(FQN)
@Public()
export class BatteryController {
  private readonly _batteries = inject(BatteryService);

  /** The batteries, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BatteryDto))
  list(input: PageQuery): HttpList<BatteryRecord> {
    const rows = this._batteries.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One battery. */
  @Get('/:batteryId')
  @Input(BatteryIdDto)
  @Output(BatteryDto)
  @Throws(NotFoundError)
  one(input: BatteryIdDto): BatteryRecord {
    return this._batteries.one(input.batteryId);
  }

  /** Adds a battery. */
  @Post()
  @Input(NewBatteryDto)
  @Output(BatteryDto)
  create(input: NewBatteryDto): BatteryRecord {
    return this._batteries.create(input);
  }

  /** Changes the given fields of a battery. */
  @Patch('/:batteryId')
  @Input(BatteryPatchDto)
  @Output(BatteryDto)
  @Throws(NotFoundError)
  update(input: BatteryPatchDto): BatteryRecord {
    return this._batteries.update(input);
  }

  /** Removes a battery. */
  @Delete('/:batteryId')
  @Input(BatteryIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BatteryIdDto): void {
    this._batteries.remove(input.batteryId);
  }
}
