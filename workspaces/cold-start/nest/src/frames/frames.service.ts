import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateFrameDto } from './dto/create-frame.dto.ts';
import { UpdateFrameDto } from './dto/update-frame.dto.ts';
import { Frame } from './entities/frame.entity.ts';

/** What the shop does with its frames, kept in memory. */
@Injectable()
export class FramesService {
  private readonly rows = new Map<string, Frame>([
    [
      'frame-1',
      Object.assign(new Frame(), { id: 'frame-1', name: 'First frame', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a frame under the next id. */
  create(createFrameDto: CreateFrameDto): Frame {
    this.lastId += 1;
    const row = Object.assign(new Frame(), createFrameDto, { id: `frame-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every frame. */
  findAll(): Frame[] {
    return [...this.rows.values()];
  }

  /** One frame; a 404 for an id the shop has not. */
  findOne(id: string): Frame {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Frame ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a frame. */
  update(id: string, updateFrameDto: UpdateFrameDto): Frame {
    return Object.assign(this.findOne(id), updateFrameDto);
  }

  /** Removes a frame; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Frame ${id} not found`);
    }
  }
}
