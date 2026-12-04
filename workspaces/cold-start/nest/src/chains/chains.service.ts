import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateChainDto } from './dto/create-chain.dto.ts';
import { UpdateChainDto } from './dto/update-chain.dto.ts';
import { Chain } from './entities/chain.entity.ts';

/** What the shop does with its chains, kept in memory. */
@Injectable()
export class ChainsService {
  private readonly rows = new Map<string, Chain>([
    [
      'chain-1',
      Object.assign(new Chain(), { id: 'chain-1', name: 'First chain', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a chain under the next id. */
  create(createChainDto: CreateChainDto): Chain {
    this.lastId += 1;
    const row = Object.assign(new Chain(), createChainDto, { id: `chain-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every chain. */
  findAll(): Chain[] {
    return [...this.rows.values()];
  }

  /** One chain; a 404 for an id the shop has not. */
  findOne(id: string): Chain {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Chain ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a chain. */
  update(id: string, updateChainDto: UpdateChainDto): Chain {
    return Object.assign(this.findOne(id), updateChainDto);
  }

  /** Removes a chain; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Chain ${id} not found`);
    }
  }
}
