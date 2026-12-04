import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { RackIdDto } from './rack-id.dto.ts';
import { RackPatchDto } from './rack-patch.dto.ts';
import { RackDto } from './rack.dto.ts';
import type { RackRecord } from './rack.record.ts';
import { RackService } from './rack.service.ts';
import { NewRackDto } from './new-rack.dto.ts';

/** The HTTP API of the racks: `/racks`. */
@Controller({ path: '/racks' })
@Fqn(FQN)
@Public()
export class RackController {
  private readonly _racks = inject(RackService);

  /** The racks, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(RackDto))
  list(input: PageQuery): HttpList<RackRecord> {
    const rows = this._racks.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One rack. */
  @Get('/:rackId')
  @Input(RackIdDto)
  @Output(RackDto)
  @Throws(NotFoundError)
  one(input: RackIdDto): RackRecord {
    return this._racks.one(input.rackId);
  }

  /** Adds a rack. */
  @Post()
  @Input(NewRackDto)
  @Output(RackDto)
  create(input: NewRackDto): RackRecord {
    return this._racks.create(input);
  }

  /** Changes the given fields of a rack. */
  @Patch('/:rackId')
  @Input(RackPatchDto)
  @Output(RackDto)
  @Throws(NotFoundError)
  update(input: RackPatchDto): RackRecord {
    return this._racks.update(input);
  }

  /** Removes a rack. */
  @Delete('/:rackId')
  @Input(RackIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: RackIdDto): void {
    this._racks.remove(input.rackId);
  }
}
