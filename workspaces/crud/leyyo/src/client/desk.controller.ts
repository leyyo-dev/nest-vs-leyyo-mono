import { Fqn, Inject, Input, NoInput, Output } from '@leyyo/core';
import { Delete, Get, Patch, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeIdDto, BikePatchDto, BikeQuery, NewBikeDto } from '#bike-api';
import { FQN } from '../shop/namespace.ts';
import type { Shape } from '../shop/shape.ts';
import { BikeRemote } from './bike.remote.ts';
import { DeskBikeIdDto } from './desk-bike-id.dto.ts';
import { DeskNewBikeDto } from './desk-new-bike.dto.ts';
import { DeskPriceDto } from './desk-price.dto.ts';

/** The sales desk of the bike shop: a service of its own that calls the bike service. */
@Controller({ path: '/desk' })
@Public()
@Fqn(FQN)
export class DeskController {
  @Inject(BikeRemote)
  private accessor _bikes!: BikeRemote;

  /** How many bikes the shop has. */
  @Get('/count')
  @NoInput()
  @Output('unknown')
  async count(): Promise<unknown> {
    const query: Shape<BikeQuery> = { limit: 100, offset: 0 };
    const page = await this._bikes.list(query);
    return { count: page.items.length };
  }

  /** The price label of a bike. */
  @Get('/labels/:bikeId')
  @Input(DeskBikeIdDto)
  @Output('unknown')
  async label(input: DeskBikeIdDto): Promise<unknown> {
    const id: Shape<BikeIdDto> = { bikeId: input.bikeId };
    const bike = await this._bikes.one(id);
    return { label: `${bike.model}: ${(bike.price / 100).toFixed(2)} EUR` };
  }

  /** Adds a bike to the shop. */
  @Post('/bikes')
  @Input(DeskNewBikeDto)
  @Output('unknown')
  async add(input: DeskNewBikeDto): Promise<unknown> {
    const body: Shape<NewBikeDto> = { model: input.model, price: input.price };
    const bike = await this._bikes.create(body);
    return { id: bike.id };
  }

  /** Changes the price of a bike. */
  @Patch('/prices/:bikeId')
  @Input(DeskPriceDto)
  @Output('unknown')
  async reprice(input: DeskPriceDto): Promise<unknown> {
    const body: Shape<BikePatchDto> = { bikeId: input.bikeId, price: input.price };
    const bike = await this._bikes.update(body);
    return { price: bike.price };
  }

  /** Takes a bike out of the shop. */
  @Delete('/bikes/:bikeId')
  @Input(DeskBikeIdDto)
  @Output('unknown')
  async drop(input: DeskBikeIdDto): Promise<unknown> {
    const id: Shape<BikeIdDto> = { bikeId: input.bikeId };
    await this._bikes.remove(id);
    return { removed: true };
  }
}
