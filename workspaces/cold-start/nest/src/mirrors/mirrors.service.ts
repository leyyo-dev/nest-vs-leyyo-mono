import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateMirrorDto } from './dto/create-mirror.dto.ts';
import { UpdateMirrorDto } from './dto/update-mirror.dto.ts';
import { Mirror } from './entities/mirror.entity.ts';

/** What the shop does with its mirrors, kept in memory. */
@Injectable()
export class MirrorsService {
  private readonly rows = new Map<string, Mirror>([
    [
      'mirror-1',
      Object.assign(new Mirror(), { id: 'mirror-1', name: 'First mirror', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a mirror under the next id. */
  create(createMirrorDto: CreateMirrorDto): Mirror {
    this.lastId += 1;
    const row = Object.assign(new Mirror(), createMirrorDto, {
      id: `mirror-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every mirror. */
  findAll(): Mirror[] {
    return [...this.rows.values()];
  }

  /** One mirror; a 404 for an id the shop has not. */
  findOne(id: string): Mirror {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Mirror ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a mirror. */
  update(id: string, updateMirrorDto: UpdateMirrorDto): Mirror {
    return Object.assign(this.findOne(id), updateMirrorDto);
  }

  /** Removes a mirror; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Mirror ${id} not found`);
    }
  }
}
