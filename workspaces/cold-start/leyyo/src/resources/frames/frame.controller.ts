import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { FrameIdDto } from './frame-id.dto.ts';
import { FramePatchDto } from './frame-patch.dto.ts';
import { FrameDto } from './frame.dto.ts';
import type { FrameRecord } from './frame.record.ts';
import { FrameService } from './frame.service.ts';
import { NewFrameDto } from './new-frame.dto.ts';

/** The HTTP API of the frames: `/frames`. */
@Controller({ path: '/frames' })
@Fqn(FQN)
@Public()
export class FrameController {
  private readonly _frames = inject(FrameService);

  /** The frames, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(FrameDto))
  list(input: PageQuery): HttpList<FrameRecord> {
    const rows = this._frames.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One frame. */
  @Get('/:frameId')
  @Input(FrameIdDto)
  @Output(FrameDto)
  @Throws(NotFoundError)
  one(input: FrameIdDto): FrameRecord {
    return this._frames.one(input.frameId);
  }

  /** Adds a frame. */
  @Post()
  @Input(NewFrameDto)
  @Output(FrameDto)
  create(input: NewFrameDto): FrameRecord {
    return this._frames.create(input);
  }

  /** Changes the given fields of a frame. */
  @Patch('/:frameId')
  @Input(FramePatchDto)
  @Output(FrameDto)
  @Throws(NotFoundError)
  update(input: FramePatchDto): FrameRecord {
    return this._frames.update(input);
  }

  /** Removes a frame. */
  @Delete('/:frameId')
  @Input(FrameIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: FrameIdDto): void {
    this._frames.remove(input.frameId);
  }
}
