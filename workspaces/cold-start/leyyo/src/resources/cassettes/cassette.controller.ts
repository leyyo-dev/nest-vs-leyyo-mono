import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { CassetteIdDto } from './cassette-id.dto.ts';
import { CassettePatchDto } from './cassette-patch.dto.ts';
import { CassetteDto } from './cassette.dto.ts';
import type { CassetteRecord } from './cassette.record.ts';
import { CassetteService } from './cassette.service.ts';
import { NewCassetteDto } from './new-cassette.dto.ts';

/** The HTTP API of the cassettes: `/cassettes`. */
@Controller({ path: '/cassettes' })
@Fqn(FQN)
@Public()
export class CassetteController {
  private readonly _cassettes = inject(CassetteService);

  /** The cassettes, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(CassetteDto))
  list(input: PageQuery): HttpList<CassetteRecord> {
    const rows = this._cassettes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One cassette. */
  @Get('/:cassetteId')
  @Input(CassetteIdDto)
  @Output(CassetteDto)
  @Throws(NotFoundError)
  one(input: CassetteIdDto): CassetteRecord {
    return this._cassettes.one(input.cassetteId);
  }

  /** Adds a cassette. */
  @Post()
  @Input(NewCassetteDto)
  @Output(CassetteDto)
  create(input: NewCassetteDto): CassetteRecord {
    return this._cassettes.create(input);
  }

  /** Changes the given fields of a cassette. */
  @Patch('/:cassetteId')
  @Input(CassettePatchDto)
  @Output(CassetteDto)
  @Throws(NotFoundError)
  update(input: CassettePatchDto): CassetteRecord {
    return this._cassettes.update(input);
  }

  /** Removes a cassette. */
  @Delete('/:cassetteId')
  @Input(CassetteIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: CassetteIdDto): void {
    this._cassettes.remove(input.cassetteId);
  }
}
