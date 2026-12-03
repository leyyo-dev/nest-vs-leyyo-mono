import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DATABASE } from '../database.ts';
import { Bike } from './bike.entity.ts';

/** The bikes in PostgreSQL through TypeORM. */
@Injectable()
export class BikesService {
  constructor(
    @InjectRepository(Bike)
    private readonly bikes: Repository<Bike>,
  ) {}

  /** Every bike. */
  findAll(): Promise<Bike[]> {
    return this.bikes.find({ order: { id: 'ASC' } });
  }

  /** Counts the bikes on a statement that takes two seconds: the request in flight. */
  async countSlowly(): Promise<number> {
    const rows: { count: number }[] = await this.bikes.query(
      `SELECT count(*)::int AS count FROM ${DATABASE.schema}.bikes, pg_sleep(2)`,
    );
    return rows[0]?.count ?? 0;
  }
}
