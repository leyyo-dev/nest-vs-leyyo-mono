import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBasketDto } from './dto/create-basket.dto.ts';
import { UpdateBasketDto } from './dto/update-basket.dto.ts';
import { Basket } from './entities/basket.entity.ts';

/** What the shop does with its baskets, kept in memory. */
@Injectable()
export class BasketsService {
  private readonly rows = new Map<string, Basket>([
    [
      'basket-1',
      Object.assign(new Basket(), { id: 'basket-1', name: 'First basket', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a basket under the next id. */
  create(createBasketDto: CreateBasketDto): Basket {
    this.lastId += 1;
    const row = Object.assign(new Basket(), createBasketDto, {
      id: `basket-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every basket. */
  findAll(): Basket[] {
    return [...this.rows.values()];
  }

  /** One basket; a 404 for an id the shop has not. */
  findOne(id: string): Basket {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Basket ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a basket. */
  update(id: string, updateBasketDto: UpdateBasketDto): Basket {
    return Object.assign(this.findOne(id), updateBasketDto);
  }

  /** Removes a basket; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Basket ${id} not found`);
    }
  }
}
