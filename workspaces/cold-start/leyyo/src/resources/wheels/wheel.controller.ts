import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { WheelIdDto } from './wheel-id.dto.ts';
import { WheelPatchDto } from './wheel-patch.dto.ts';
import { WheelDto } from './wheel.dto.ts';
import type { WheelRecord } from './wheel.record.ts';
import { WheelService } from './wheel.service.ts';
import { NewWheelDto } from './new-wheel.dto.ts';

/** The HTTP API of the wheels: `/wheels`. */
@Controller({ path: '/wheels' })
@Fqn(FQN)
@Public()
export class WheelController {
  private readonly _wheels = inject(WheelService);

  /** The wheels, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(WheelDto))
  list(input: PageQuery): HttpList<WheelRecord> {
    const rows = this._wheels.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One wheel. */
  @Get('/:wheelId')
  @Input(WheelIdDto)
  @Output(WheelDto)
  @Throws(NotFoundError)
  one(input: WheelIdDto): WheelRecord {
    return this._wheels.one(input.wheelId);
  }

  /** Adds a wheel. */
  @Post()
  @Input(NewWheelDto)
  @Output(WheelDto)
  create(input: NewWheelDto): WheelRecord {
    return this._wheels.create(input);
  }

  /** Changes the given fields of a wheel. */
  @Patch('/:wheelId')
  @Input(WheelPatchDto)
  @Output(WheelDto)
  @Throws(NotFoundError)
  update(input: WheelPatchDto): WheelRecord {
    return this._wheels.update(input);
  }

  /** Removes a wheel. */
  @Delete('/:wheelId')
  @Input(WheelIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: WheelIdDto): void {
    this._wheels.remove(input.wheelId);
  }
}
