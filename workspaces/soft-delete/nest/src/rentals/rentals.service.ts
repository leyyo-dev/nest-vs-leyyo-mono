import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CreateRentalDto } from './create-rental.dto.ts';
import { Rental } from './rental.entity.ts';

/** The rentals in PostgreSQL through TypeORM. */
@Injectable()
export class RentalsService {
  constructor(
    @InjectRepository(Rental)
    private readonly rentals: Repository<Rental>,
  ) {}

  /** Stores a rental of a bike. */
  create(dto: CreateRentalDto): Promise<Rental> {
    return this.rentals.save(
      this.rentals.create({ customer: dto.customer, bike: { id: dto.bikeId } }),
    );
  }

  /** The rentals with their bikes, oldest first. */
  findAll(): Promise<Rental[]> {
    return this.rentals.find({ relations: { bike: true }, order: { id: 'ASC' } });
  }
}
