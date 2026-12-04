import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { PumpIdDto } from './pump-id.dto.ts';
import { PumpPatchDto } from './pump-patch.dto.ts';
import { PumpDto } from './pump.dto.ts';
import type { PumpRecord } from './pump.record.ts';
import { PumpService } from './pump.service.ts';
import { NewPumpDto } from './new-pump.dto.ts';

/** The HTTP API of the pumps: `/pumps`. */
@Controller({ path: '/pumps' })
@Fqn(FQN)
@Public()
export class PumpController {
  private readonly _pumps = inject(PumpService);

  /** The pumps, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(PumpDto))
  list(input: PageQuery): HttpList<PumpRecord> {
    const rows = this._pumps.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One pump. */
  @Get('/:pumpId')
  @Input(PumpIdDto)
  @Output(PumpDto)
  @Throws(NotFoundError)
  one(input: PumpIdDto): PumpRecord {
    return this._pumps.one(input.pumpId);
  }

  /** Adds a pump. */
  @Post()
  @Input(NewPumpDto)
  @Output(PumpDto)
  create(input: NewPumpDto): PumpRecord {
    return this._pumps.create(input);
  }

  /** Changes the given fields of a pump. */
  @Patch('/:pumpId')
  @Input(PumpPatchDto)
  @Output(PumpDto)
  @Throws(NotFoundError)
  update(input: PumpPatchDto): PumpRecord {
    return this._pumps.update(input);
  }

  /** Removes a pump. */
  @Delete('/:pumpId')
  @Input(PumpIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: PumpIdDto): void {
    this._pumps.remove(input.pumpId);
  }
}
