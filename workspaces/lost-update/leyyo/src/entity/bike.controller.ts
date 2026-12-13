import { setTimeout as pause } from 'node:timers/promises';
import { config, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { EntityController } from '@leyyo/entity-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EntityBikeIdDto } from './bike-id.dto.ts';
import { BikeApi } from './bike.api.ts';
import { entityBikes } from './bike.repo.ts';
import { Bike } from './bike.ts';
import { SaleConfig } from './sale.config.ts';

/** Serves `BikeApi` from the repository, and three routes of its own that sell a bike. */
@Controller()
@Public()
export class BikeController extends EntityController(BikeApi, Bike) {
  /** Sells one bike: reads the stock, takes one off and writes it back, at any revision. */
  @Post('/:id/sell')
  @Input(EntityBikeIdDto)
  @Output(Bike)
  async sell(input: EntityBikeIdDto): Promise<Bike> {
    const bike = await entityBikes.get(input.id);
    await pause(config.get(SaleConfig).pauseMs);
    return entityBikes.update(input.id, { stock: bike.stock - 1 });
  }

  /** The same sale, written only while the bike is at the revision that was read. */
  @Post('/:id/sell-checked')
  @Input(EntityBikeIdDto)
  @Output(Bike)
  async sellChecked(input: EntityBikeIdDto): Promise<Bike> {
    const bike = await entityBikes.get(input.id);
    await pause(config.get(SaleConfig).pauseMs);
    return entityBikes.update(input.id, { stock: bike.stock - 1 }, { revision: bike._revision });
  }

  /**
   * The same sale worked out from the record as the store holds it (`change`): on a conflict the
   * record is read again and the sale worked out again, so no sale is lost and none is refused
   * while the repository's tries last.
   */
  @Post('/:id/sell-changed')
  @Input(EntityBikeIdDto)
  @Output(Bike)
  async sellChanged(input: EntityBikeIdDto): Promise<Bike> {
    return entityBikes.change(input.id, async (bike) => {
      await pause(config.get(SaleConfig).pauseMs);
      return { stock: bike.stock - 1 };
    });
  }
}
