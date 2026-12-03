import { Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import './bike.dto.ts';
import { BikeRepo, type Bike } from './bike.repo.ts';

/** The bikes over HTTP: the routes that need the database. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** Every bike. */
  @Get()
  @NoInput()
  @Output('velo.shop.Bike[]')
  list(): Promise<readonly Bike[]> {
    return this._bikes.list();
  }

  /** The number of bikes, two seconds later. */
  @Get('/count')
  @NoInput()
  @Output('number')
  count(): Promise<number> {
    return this._bikes.countSlowly();
  }
}
