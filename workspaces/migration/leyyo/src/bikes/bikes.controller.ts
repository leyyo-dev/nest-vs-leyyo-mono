import { Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
// The DTO is named by its FQN in `@Output`, so its module is loaded here.
import './bike.dto.ts';
import type { Bike } from './bike.dto.ts';
import { BikeRepo } from './bike.repo.ts';

/** The bikes over HTTP. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** Every bike. */
  @Get()
  @Output('velo.shop.Bike[]')
  list(): Promise<readonly Bike[]> {
    return this._bikes.list();
  }
}
