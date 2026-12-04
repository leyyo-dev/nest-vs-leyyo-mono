import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { HelmetIdDto } from './helmet-id.dto.ts';
import { HelmetPatchDto } from './helmet-patch.dto.ts';
import { HelmetDto } from './helmet.dto.ts';
import type { HelmetRecord } from './helmet.record.ts';
import { HelmetService } from './helmet.service.ts';
import { NewHelmetDto } from './new-helmet.dto.ts';

/** The HTTP API of the helmets: `/helmets`. */
@Controller({ path: '/helmets' })
@Fqn(FQN)
@Public()
export class HelmetController {
  private readonly _helmets = inject(HelmetService);

  /** The helmets, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(HelmetDto))
  list(input: PageQuery): HttpList<HelmetRecord> {
    const rows = this._helmets.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One helmet. */
  @Get('/:helmetId')
  @Input(HelmetIdDto)
  @Output(HelmetDto)
  @Throws(NotFoundError)
  one(input: HelmetIdDto): HelmetRecord {
    return this._helmets.one(input.helmetId);
  }

  /** Adds a helmet. */
  @Post()
  @Input(NewHelmetDto)
  @Output(HelmetDto)
  create(input: NewHelmetDto): HelmetRecord {
    return this._helmets.create(input);
  }

  /** Changes the given fields of a helmet. */
  @Patch('/:helmetId')
  @Input(HelmetPatchDto)
  @Output(HelmetDto)
  @Throws(NotFoundError)
  update(input: HelmetPatchDto): HelmetRecord {
    return this._helmets.update(input);
  }

  /** Removes a helmet. */
  @Delete('/:helmetId')
  @Input(HelmetIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: HelmetIdDto): void {
    this._helmets.remove(input.helmetId);
  }
}
