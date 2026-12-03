import { Controller } from '@nestjs/common';
import { BikeDto, NewBikeDto } from './bike.dto.ts';
import { CrudController } from '../mixin/crud.controller.ts';

/** The bikes of the shop. */
@Controller('bikes')
export class BikesController extends CrudController({
  entity: 'bike',
  dto: BikeDto,
  create: NewBikeDto,
}) {}
