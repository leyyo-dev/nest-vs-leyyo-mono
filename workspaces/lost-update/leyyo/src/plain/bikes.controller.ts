import { Inject, Input, Output } from '@leyyo/core';
import { Delete, Get, Patch, Post, Put } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto, BikePatchDto, BikePutDto, type BikeRow } from '../bikes/bike.dto.ts';
import { BikeRepo } from '../bikes/bike.repo.ts';

/** The bikes over HTTP with no code against a lost update: every write is unconditional. */
@Controller({ path: '/plain/bikes' })
@Public()
export class PlainBikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** A bike. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output('velo.shop.BikeRow | undefined')
  one(input: BikeIdDto): Promise<BikeRow | undefined> {
    return this._bikes.find(input.id);
  }

  /** The whole bike as the client has it. */
  @Put('/:id')
  @Input(BikePutDto)
  @Output('velo.shop.BikeRow | undefined')
  replace(input: BikePutDto): Promise<BikeRow | undefined> {
    return this._bikes.replace(input.id, input);
  }

  /** The fields the client changed. */
  @Patch('/:id')
  @Input(BikePatchDto)
  @Output('velo.shop.BikeRow | undefined')
  patch(input: BikePatchDto): Promise<BikeRow | undefined> {
    return this._bikes.patch(input.id, input);
  }

  /** Sells one bike: reads the stock, takes one off and writes it back. */
  @Post('/:id/sell')
  @Input(BikeIdDto)
  @Output('velo.shop.BikeRow | undefined')
  async sell(input: BikeIdDto): Promise<BikeRow | undefined> {
    const bike = await this._bikes.find(input.id);
    return bike && this._bikes.patch(input.id, { stock: bike.stock - 1 });
  }

  /** Sells one bike in one statement, `stock = stock - 1`. */
  @Post('/:id/sell-atomic')
  @Input(BikeIdDto)
  @Output('velo.shop.BikeRow | undefined')
  sellAtomic(input: BikeIdDto): Promise<BikeRow | undefined> {
    return this._bikes.sellOne(input.id);
  }

  /** Deletes a bike. */
  @Delete('/:id')
  @Input(BikeIdDto)
  @Output('undefined')
  async remove(input: BikeIdDto): Promise<void> {
    await this._bikes.remove(input.id);
  }
}
