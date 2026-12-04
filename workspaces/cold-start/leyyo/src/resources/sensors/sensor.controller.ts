import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { SensorIdDto } from './sensor-id.dto.ts';
import { SensorPatchDto } from './sensor-patch.dto.ts';
import { SensorDto } from './sensor.dto.ts';
import type { SensorRecord } from './sensor.record.ts';
import { SensorService } from './sensor.service.ts';
import { NewSensorDto } from './new-sensor.dto.ts';

/** The HTTP API of the sensors: `/sensors`. */
@Controller({ path: '/sensors' })
@Fqn(FQN)
@Public()
export class SensorController {
  private readonly _sensors = inject(SensorService);

  /** The sensors, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(SensorDto))
  list(input: PageQuery): HttpList<SensorRecord> {
    const rows = this._sensors.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One sensor. */
  @Get('/:sensorId')
  @Input(SensorIdDto)
  @Output(SensorDto)
  @Throws(NotFoundError)
  one(input: SensorIdDto): SensorRecord {
    return this._sensors.one(input.sensorId);
  }

  /** Adds a sensor. */
  @Post()
  @Input(NewSensorDto)
  @Output(SensorDto)
  create(input: NewSensorDto): SensorRecord {
    return this._sensors.create(input);
  }

  /** Changes the given fields of a sensor. */
  @Patch('/:sensorId')
  @Input(SensorPatchDto)
  @Output(SensorDto)
  @Throws(NotFoundError)
  update(input: SensorPatchDto): SensorRecord {
    return this._sensors.update(input);
  }

  /** Removes a sensor. */
  @Delete('/:sensorId')
  @Input(SensorIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: SensorIdDto): void {
    this._sensors.remove(input.sensorId);
  }
}
