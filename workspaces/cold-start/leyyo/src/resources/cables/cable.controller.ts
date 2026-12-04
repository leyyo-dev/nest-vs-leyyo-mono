import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { CableIdDto } from './cable-id.dto.ts';
import { CablePatchDto } from './cable-patch.dto.ts';
import { CableDto } from './cable.dto.ts';
import type { CableRecord } from './cable.record.ts';
import { CableService } from './cable.service.ts';
import { NewCableDto } from './new-cable.dto.ts';

/** The HTTP API of the cables: `/cables`. */
@Controller({ path: '/cables' })
@Fqn(FQN)
@Public()
export class CableController {
  private readonly _cables = inject(CableService);

  /** The cables, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(CableDto))
  list(input: PageQuery): HttpList<CableRecord> {
    const rows = this._cables.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One cable. */
  @Get('/:cableId')
  @Input(CableIdDto)
  @Output(CableDto)
  @Throws(NotFoundError)
  one(input: CableIdDto): CableRecord {
    return this._cables.one(input.cableId);
  }

  /** Adds a cable. */
  @Post()
  @Input(NewCableDto)
  @Output(CableDto)
  create(input: NewCableDto): CableRecord {
    return this._cables.create(input);
  }

  /** Changes the given fields of a cable. */
  @Patch('/:cableId')
  @Input(CablePatchDto)
  @Output(CableDto)
  @Throws(NotFoundError)
  update(input: CablePatchDto): CableRecord {
    return this._cables.update(input);
  }

  /** Removes a cable. */
  @Delete('/:cableId')
  @Input(CableIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: CableIdDto): void {
    this._cables.remove(input.cableId);
  }
}
