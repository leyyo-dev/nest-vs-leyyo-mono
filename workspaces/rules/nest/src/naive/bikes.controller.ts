import { Controller } from '@nestjs/common';
import { NaiveCrudController } from './crud.controller.ts';
import { BikeDto, NewBikeDto } from '../bikes/bike.dto.ts';

/** The bikes of the shop on the naive mixin. */
@Controller('bikes')
export class BikesController extends NaiveCrudController({
  entity: 'bike',
  dto: BikeDto,
  create: NewBikeDto,
}) {}
