import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateDisplayDto } from './dto/create-display.dto.ts';
import { UpdateDisplayDto } from './dto/update-display.dto.ts';
import { Display } from './entities/display.entity.ts';

/** What the shop does with its displays, kept in memory. */
@Injectable()
export class DisplaysService {
  private readonly rows = new Map<string, Display>([
    [
      'display-1',
      Object.assign(new Display(), {
        id: 'display-1',
        name: 'First display',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a display under the next id. */
  create(createDisplayDto: CreateDisplayDto): Display {
    this.lastId += 1;
    const row = Object.assign(new Display(), createDisplayDto, {
      id: `display-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every display. */
  findAll(): Display[] {
    return [...this.rows.values()];
  }

  /** One display; a 404 for an id the shop has not. */
  findOne(id: string): Display {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Display ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a display. */
  update(id: string, updateDisplayDto: UpdateDisplayDto): Display {
    return Object.assign(this.findOne(id), updateDisplayDto);
  }

  /** Removes a display; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Display ${id} not found`);
    }
  }
}
