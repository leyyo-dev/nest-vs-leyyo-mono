import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiCreatedResponse } from '@nestjs/swagger';
import { BikesService } from './bikes.service.ts';
import { ReservationDto } from './reservation.dto.ts';
import { ReserveBikeDto } from './reserve-bike.dto.ts';

/** The bikes of the shop. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikesService: BikesService) {}

  /** Holds bikes back for a customer. */
  @Post(':bikeId/reservations')
  @ApiCreatedResponse({ type: ReservationDto })
  reserve(@Param('bikeId') bikeId: string, @Body() order: ReserveBikeDto): ReservationDto {
    return this.bikesService.reserve(bikeId, order);
  }
}
