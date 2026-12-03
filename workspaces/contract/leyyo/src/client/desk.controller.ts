/* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- the DTO classes of a Leyyo contract are data: its READMEs pass and return plain objects, which the framework casts */
import { Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeNotFoundError, OutOfStockError } from '#stock-api';
import { DeskBikeDto } from './desk-bike.dto.ts';
import { DeskBranchStockDto } from './desk-branch-stock.dto.ts';
import { DeskBranchDto } from './desk-branch.dto.ts';
import { DeskReservationDto } from './desk-reservation.dto.ts';
import { DeskReserveDto } from './desk-reserve.dto.ts';
import { DeskStockDto } from './desk-stock.dto.ts';
import { StockRemote } from './stock.remote.ts';

/** The sales desk of the bike shop: a service of its own that asks the stock service. */
@Controller({ path: '/desk' })
@Public()
export class DeskController {
  @Inject(StockRemote)
  private accessor _stock!: StockRemote;

  /** How many of a bike are left; an error of the stock service passes through. */
  @Get('/bikes/:bikeId')
  @Input(DeskBikeDto)
  @Output(DeskStockDto)
  async bike(input: DeskBikeDto): Promise<DeskStockDto> {
    const stock = await this._stock.one({ bikeId: input.bikeId });
    return { bikeId: stock.bikeId, quantity: stock.quantity };
  }

  /** Holds bikes back; an unknown bike and a sold-out one are answers, not errors. */
  @Post('/reservations')
  @Input(DeskReserveDto)
  @Output(DeskReservationDto)
  async reserve(input: DeskReserveDto): Promise<DeskReservationDto> {
    try {
      const reservation = await this._stock.reserve({
        bikeId: input.bikeId,
        quantity: input.quantity,
      });
      return { result: 'reserved', reservationId: reservation.reservationId };
    } catch (e) {
      if (e instanceof BikeNotFoundError) {
        return { result: 'unknown-bike' };
      }
      if (e instanceof OutOfStockError) {
        return { result: 'sold-out', available: e.params['available'] as number };
      }
      throw e;
    }
  }

  /** The first two bikes of a branch. */
  @Get('/branches/:branch')
  @Input(DeskBranchDto)
  @Output(DeskBranchStockDto)
  async branch(input: DeskBranchDto): Promise<DeskBranchStockDto> {
    const page = await this._stock.list({ branch: input.branch, limit: 2, offset: 0 });
    return { total: page.pagination.total ?? 0, bikeIds: page.items.map((i) => i.bikeId) };
  }
}
