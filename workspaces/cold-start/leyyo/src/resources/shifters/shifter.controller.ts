import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ShifterIdDto } from './shifter-id.dto.ts';
import { ShifterPatchDto } from './shifter-patch.dto.ts';
import { ShifterDto } from './shifter.dto.ts';
import type { ShifterRecord } from './shifter.record.ts';
import { ShifterService } from './shifter.service.ts';
import { NewShifterDto } from './new-shifter.dto.ts';

/** The HTTP API of the shifters: `/shifters`. */
@Controller({ path: '/shifters' })
@Fqn(FQN)
@Public()
export class ShifterController {
  private readonly _shifters = inject(ShifterService);

  /** The shifters, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(ShifterDto))
  list(input: PageQuery): HttpList<ShifterRecord> {
    const rows = this._shifters.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One shifter. */
  @Get('/:shifterId')
  @Input(ShifterIdDto)
  @Output(ShifterDto)
  @Throws(NotFoundError)
  one(input: ShifterIdDto): ShifterRecord {
    return this._shifters.one(input.shifterId);
  }

  /** Adds a shifter. */
  @Post()
  @Input(NewShifterDto)
  @Output(ShifterDto)
  create(input: NewShifterDto): ShifterRecord {
    return this._shifters.create(input);
  }

  /** Changes the given fields of a shifter. */
  @Patch('/:shifterId')
  @Input(ShifterPatchDto)
  @Output(ShifterDto)
  @Throws(NotFoundError)
  update(input: ShifterPatchDto): ShifterRecord {
    return this._shifters.update(input);
  }

  /** Removes a shifter. */
  @Delete('/:shifterId')
  @Input(ShifterIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ShifterIdDto): void {
    this._shifters.remove(input.shifterId);
  }
}
