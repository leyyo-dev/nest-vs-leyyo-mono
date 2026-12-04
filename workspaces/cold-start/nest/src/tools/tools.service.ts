import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateToolDto } from './dto/create-tool.dto.ts';
import { UpdateToolDto } from './dto/update-tool.dto.ts';
import { Tool } from './entities/tool.entity.ts';

/** What the shop does with its tools, kept in memory. */
@Injectable()
export class ToolsService {
  private readonly rows = new Map<string, Tool>([
    [
      'tool-1',
      Object.assign(new Tool(), { id: 'tool-1', name: 'First tool', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a tool under the next id. */
  create(createToolDto: CreateToolDto): Tool {
    this.lastId += 1;
    const row = Object.assign(new Tool(), createToolDto, { id: `tool-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every tool. */
  findAll(): Tool[] {
    return [...this.rows.values()];
  }

  /** One tool; a 404 for an id the shop has not. */
  findOne(id: string): Tool {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Tool ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a tool. */
  update(id: string, updateToolDto: UpdateToolDto): Tool {
    return Object.assign(this.findOne(id), updateToolDto);
  }

  /** Removes a tool; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Tool ${id} not found`);
    }
  }
}
