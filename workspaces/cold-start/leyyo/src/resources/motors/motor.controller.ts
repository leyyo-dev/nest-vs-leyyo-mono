import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { MotorIdDto } from './motor-id.dto.ts';
import { MotorPatchDto } from './motor-patch.dto.ts';
import { MotorDto } from './motor.dto.ts';
import type { MotorRecord } from './motor.record.ts';
import { MotorService } from './motor.service.ts';
import { NewMotorDto } from './new-motor.dto.ts';

/** The HTTP API of the motors: `/motors`. */
@Controller({ path: '/motors' })
@Fqn(FQN)
@Public()
export class MotorController {
  private readonly _motors = inject(MotorService);

  /** The motors, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(MotorDto))
  list(input: PageQuery): HttpList<MotorRecord> {
    const rows = this._motors.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One motor. */
  @Get('/:motorId')
  @Input(MotorIdDto)
  @Output(MotorDto)
  @Throws(NotFoundError)
  one(input: MotorIdDto): MotorRecord {
    return this._motors.one(input.motorId);
  }

  /** Adds a motor. */
  @Post()
  @Input(NewMotorDto)
  @Output(MotorDto)
  create(input: NewMotorDto): MotorRecord {
    return this._motors.create(input);
  }

  /** Changes the given fields of a motor. */
  @Patch('/:motorId')
  @Input(MotorPatchDto)
  @Output(MotorDto)
  @Throws(NotFoundError)
  update(input: MotorPatchDto): MotorRecord {
    return this._motors.update(input);
  }

  /** Removes a motor. */
  @Delete('/:motorId')
  @Input(MotorIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: MotorIdDto): void {
    this._motors.remove(input.motorId);
  }
}
