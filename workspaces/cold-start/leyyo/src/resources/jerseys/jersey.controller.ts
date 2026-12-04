import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { JerseyIdDto } from './jersey-id.dto.ts';
import { JerseyPatchDto } from './jersey-patch.dto.ts';
import { JerseyDto } from './jersey.dto.ts';
import type { JerseyRecord } from './jersey.record.ts';
import { JerseyService } from './jersey.service.ts';
import { NewJerseyDto } from './new-jersey.dto.ts';

/** The HTTP API of the jerseys: `/jerseys`. */
@Controller({ path: '/jerseys' })
@Fqn(FQN)
@Public()
export class JerseyController {
  private readonly _jerseys = inject(JerseyService);

  /** The jerseys, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(JerseyDto))
  list(input: PageQuery): HttpList<JerseyRecord> {
    const rows = this._jerseys.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One jersey. */
  @Get('/:jerseyId')
  @Input(JerseyIdDto)
  @Output(JerseyDto)
  @Throws(NotFoundError)
  one(input: JerseyIdDto): JerseyRecord {
    return this._jerseys.one(input.jerseyId);
  }

  /** Adds a jersey. */
  @Post()
  @Input(NewJerseyDto)
  @Output(JerseyDto)
  create(input: NewJerseyDto): JerseyRecord {
    return this._jerseys.create(input);
  }

  /** Changes the given fields of a jersey. */
  @Patch('/:jerseyId')
  @Input(JerseyPatchDto)
  @Output(JerseyDto)
  @Throws(NotFoundError)
  update(input: JerseyPatchDto): JerseyRecord {
    return this._jerseys.update(input);
  }

  /** Removes a jersey. */
  @Delete('/:jerseyId')
  @Input(JerseyIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: JerseyIdDto): void {
    this._jerseys.remove(input.jerseyId);
  }
}
