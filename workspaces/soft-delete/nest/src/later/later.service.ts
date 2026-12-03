import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Bike } from '../bikes/bike.entity.ts';
import { Rental } from '../rentals/rental.entity.ts';

/** The reads added later, each written without thinking of `deletedAt`. */
@Injectable()
export class LaterService {
  constructor(
    @InjectRepository(Bike)
    private readonly bikes: Repository<Bike>,
    @InjectRepository(Rental)
    private readonly rentals: Repository<Rental>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /** A new list with the query builder: the bikes under 1000. */
  cheap(): Promise<Bike[]> {
    return this.bikes
      .createQueryBuilder('bike')
      .where('bike.price < :price', { price: 1000 })
      .orderBy('bike.id')
      .getMany();
  }

  /** A new read by a unique value: the price of the bike with the SKU. */
  async price(sku: string): Promise<number | undefined> {
    return (await this.bikes.findOneBy({ sku }))?.price;
  }

  /** A report in SQL written by hand. */
  async skus(): Promise<string[]> {
    const rows: { sku: string }[] = await this.dataSource.query(
      'SELECT sku FROM nvl_soft_delete_nest.bikes ORDER BY 1',
    );
    return rows.map((r) => r.sku);
  }

  /** The rentals with their bikes, joined with the query builder. */
  joined(): Promise<Rental[]> {
    return this.rentals
      .createQueryBuilder('rental')
      .leftJoinAndSelect('rental.bike', 'bike')
      .orderBy('rental.id')
      .getMany();
  }

  /** The value of the stock, summed with the query builder. */
  async stockValue(): Promise<number> {
    const row = await this.bikes
      .createQueryBuilder('bike')
      .select('SUM(bike.price)', 'total')
      .getRawOne<{ total: string | null }>();
    return Number(row?.total ?? 0);
  }

  /** A price change of every bike of a model, with the query builder. */
  async reprice(model: string, price: number): Promise<number> {
    const result = await this.bikes
      .createQueryBuilder()
      .update(Bike)
      .set({ price })
      .where('model = :model', { model })
      .execute();
    return result.affected ?? 0;
  }
}
