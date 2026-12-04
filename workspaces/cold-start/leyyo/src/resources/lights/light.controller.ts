import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { LightIdDto } from './light-id.dto.ts';
import { LightPatchDto } from './light-patch.dto.ts';
import { LightDto } from './light.dto.ts';
import type { LightRecord } from './light.record.ts';
import { LightService } from './light.service.ts';
import { NewLightDto } from './new-light.dto.ts';

/** The HTTP API of the lights: `/lights`. */
@Controller({ path: '/lights' })
@Fqn(FQN)
@Public()
export class LightController {
  private readonly _lights = inject(LightService);

  /** The lights, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(LightDto))
  list(input: PageQuery): HttpList<LightRecord> {
    const rows = this._lights.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One light. */
  @Get('/:lightId')
  @Input(LightIdDto)
  @Output(LightDto)
  @Throws(NotFoundError)
  one(input: LightIdDto): LightRecord {
    return this._lights.one(input.lightId);
  }

  /** Adds a light. */
  @Post()
  @Input(NewLightDto)
  @Output(LightDto)
  create(input: NewLightDto): LightRecord {
    return this._lights.create(input);
  }

  /** Changes the given fields of a light. */
  @Patch('/:lightId')
  @Input(LightPatchDto)
  @Output(LightDto)
  @Throws(NotFoundError)
  update(input: LightPatchDto): LightRecord {
    return this._lights.update(input);
  }

  /** Removes a light. */
  @Delete('/:lightId')
  @Input(LightIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: LightIdDto): void {
    this._lights.remove(input.lightId);
  }
}
