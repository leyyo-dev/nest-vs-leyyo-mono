import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { DisplayIdDto } from './display-id.dto.ts';
import { DisplayPatchDto } from './display-patch.dto.ts';
import { DisplayDto } from './display.dto.ts';
import type { DisplayRecord } from './display.record.ts';
import { DisplayService } from './display.service.ts';
import { NewDisplayDto } from './new-display.dto.ts';

/** The HTTP API of the displays: `/displays`. */
@Controller({ path: '/displays' })
@Fqn(FQN)
@Public()
export class DisplayController {
  private readonly _displays = inject(DisplayService);

  /** The displays, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(DisplayDto))
  list(input: PageQuery): HttpList<DisplayRecord> {
    const rows = this._displays.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One display. */
  @Get('/:displayId')
  @Input(DisplayIdDto)
  @Output(DisplayDto)
  @Throws(NotFoundError)
  one(input: DisplayIdDto): DisplayRecord {
    return this._displays.one(input.displayId);
  }

  /** Adds a display. */
  @Post()
  @Input(NewDisplayDto)
  @Output(DisplayDto)
  create(input: NewDisplayDto): DisplayRecord {
    return this._displays.create(input);
  }

  /** Changes the given fields of a display. */
  @Patch('/:displayId')
  @Input(DisplayPatchDto)
  @Output(DisplayDto)
  @Throws(NotFoundError)
  update(input: DisplayPatchDto): DisplayRecord {
    return this._displays.update(input);
  }

  /** Removes a display. */
  @Delete('/:displayId')
  @Input(DisplayIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: DisplayIdDto): void {
    this._displays.remove(input.displayId);
  }
}
