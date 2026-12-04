import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BrakeIdDto } from './brake-id.dto.ts';
import { BrakePatchDto } from './brake-patch.dto.ts';
import { BrakeDto } from './brake.dto.ts';
import type { BrakeRecord } from './brake.record.ts';
import { BrakeService } from './brake.service.ts';
import { NewBrakeDto } from './new-brake.dto.ts';

/** The HTTP API of the brakes: `/brakes`. */
@Controller({ path: '/brakes' })
@Fqn(FQN)
@Public()
export class BrakeController {
  private readonly _brakes = inject(BrakeService);

  /** The brakes, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BrakeDto))
  list(input: PageQuery): HttpList<BrakeRecord> {
    const rows = this._brakes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One brake. */
  @Get('/:brakeId')
  @Input(BrakeIdDto)
  @Output(BrakeDto)
  @Throws(NotFoundError)
  one(input: BrakeIdDto): BrakeRecord {
    return this._brakes.one(input.brakeId);
  }

  /** Adds a brake. */
  @Post()
  @Input(NewBrakeDto)
  @Output(BrakeDto)
  create(input: NewBrakeDto): BrakeRecord {
    return this._brakes.create(input);
  }

  /** Changes the given fields of a brake. */
  @Patch('/:brakeId')
  @Input(BrakePatchDto)
  @Output(BrakeDto)
  @Throws(NotFoundError)
  update(input: BrakePatchDto): BrakeRecord {
    return this._brakes.update(input);
  }

  /** Removes a brake. */
  @Delete('/:brakeId')
  @Input(BrakeIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BrakeIdDto): void {
    this._brakes.remove(input.brakeId);
  }
}
