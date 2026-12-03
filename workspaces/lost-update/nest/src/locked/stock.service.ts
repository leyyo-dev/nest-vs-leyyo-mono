import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Bike } from '../saved/bike.entity.ts';

/** The stock under a row lock: the read and the write of a sale are one transaction. */
@Injectable()
export class StockService {
  constructor(private readonly dataSource: DataSource) {}

  /** Sells one bike: reads it with `pessimistic_write` (`FOR UPDATE`), then saves it. */
  sell(id: number): Promise<Bike | null> {
    return this.dataSource.transaction(async (manager) => {
      const bike = await manager.findOne(Bike, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (bike === null) {
        return null;
      }
      bike.stock -= 1;
      return manager.save(bike);
    });
  }
}
