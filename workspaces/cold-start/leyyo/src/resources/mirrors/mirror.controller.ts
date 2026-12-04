import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { MirrorIdDto } from './mirror-id.dto.ts';
import { MirrorPatchDto } from './mirror-patch.dto.ts';
import { MirrorDto } from './mirror.dto.ts';
import type { MirrorRecord } from './mirror.record.ts';
import { MirrorService } from './mirror.service.ts';
import { NewMirrorDto } from './new-mirror.dto.ts';

/** The HTTP API of the mirrors: `/mirrors`. */
@Controller({ path: '/mirrors' })
@Fqn(FQN)
@Public()
export class MirrorController {
  private readonly _mirrors = inject(MirrorService);

  /** The mirrors, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(MirrorDto))
  list(input: PageQuery): HttpList<MirrorRecord> {
    const rows = this._mirrors.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One mirror. */
  @Get('/:mirrorId')
  @Input(MirrorIdDto)
  @Output(MirrorDto)
  @Throws(NotFoundError)
  one(input: MirrorIdDto): MirrorRecord {
    return this._mirrors.one(input.mirrorId);
  }

  /** Adds a mirror. */
  @Post()
  @Input(NewMirrorDto)
  @Output(MirrorDto)
  create(input: NewMirrorDto): MirrorRecord {
    return this._mirrors.create(input);
  }

  /** Changes the given fields of a mirror. */
  @Patch('/:mirrorId')
  @Input(MirrorPatchDto)
  @Output(MirrorDto)
  @Throws(NotFoundError)
  update(input: MirrorPatchDto): MirrorRecord {
    return this._mirrors.update(input);
  }

  /** Removes a mirror. */
  @Delete('/:mirrorId')
  @Input(MirrorIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: MirrorIdDto): void {
    this._mirrors.remove(input.mirrorId);
  }
}
