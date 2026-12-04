import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { HubIdDto } from './hub-id.dto.ts';
import { HubPatchDto } from './hub-patch.dto.ts';
import { HubDto } from './hub.dto.ts';
import type { HubRecord } from './hub.record.ts';
import { HubService } from './hub.service.ts';
import { NewHubDto } from './new-hub.dto.ts';

/** The HTTP API of the hubs: `/hubs`. */
@Controller({ path: '/hubs' })
@Fqn(FQN)
@Public()
export class HubController {
  private readonly _hubs = inject(HubService);

  /** The hubs, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(HubDto))
  list(input: PageQuery): HttpList<HubRecord> {
    const rows = this._hubs.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One hub. */
  @Get('/:hubId')
  @Input(HubIdDto)
  @Output(HubDto)
  @Throws(NotFoundError)
  one(input: HubIdDto): HubRecord {
    return this._hubs.one(input.hubId);
  }

  /** Adds a hub. */
  @Post()
  @Input(NewHubDto)
  @Output(HubDto)
  create(input: NewHubDto): HubRecord {
    return this._hubs.create(input);
  }

  /** Changes the given fields of a hub. */
  @Patch('/:hubId')
  @Input(HubPatchDto)
  @Output(HubDto)
  @Throws(NotFoundError)
  update(input: HubPatchDto): HubRecord {
    return this._hubs.update(input);
  }

  /** Removes a hub. */
  @Delete('/:hubId')
  @Input(HubIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: HubIdDto): void {
    this._hubs.remove(input.hubId);
  }
}
