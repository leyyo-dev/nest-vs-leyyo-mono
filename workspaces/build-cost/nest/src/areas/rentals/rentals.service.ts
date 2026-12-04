import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateRentalDto } from './dto/create-rental.dto.js';
import { UpdateRentalDto } from './dto/update-rental.dto.js';
import { Rental } from './entities/rental.entity.js';

/** What the shop does with its rentals, kept in memory. */
@Injectable()
export class RentalsService {
  private readonly rows = new Map<string, Rental>();
  private lastId = 0;

  constructor() {
    this.insert('Rental One', 1001);
  }

  /** Adds a rental under the next id. */
  create(createRentalDto: CreateRentalDto): Rental {
    return this.insert(createRentalDto.name, createRentalDto.price);
  }

  /** Every rental. */
  findAll(): Rental[] {
    return [...this.rows.values()];
  }

  /** One rental; a 404 for an id the shop has not. */
  findOne(id: string): Rental {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Rental ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a rental. */
  update(id: string, updateRentalDto: UpdateRentalDto): Rental {
    return Object.assign(this.findOne(id), updateRentalDto);
  }

  /** Removes a rental. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Rental ${id} not found`);
    }
  }

  private insert(name: string, price: number): Rental {
    this.lastId += 1;
    const row = new Rental();
    row.id = `rental-${String(this.lastId)}`;
    row.name = name;
    row.price = price;
    this.rows.set(row.id, row);
    return row;
  }
}
