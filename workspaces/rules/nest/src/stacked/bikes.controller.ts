import { Controller } from '@nestjs/common';
import { BikeDto, NewBikeDto } from '../bikes/bike.dto.ts';
import { CountedController } from '../mixin/counted.controller.ts';
import { CrudController } from '../mixin/crud.controller.ts';

/** The bikes of the shop on two mixins: the five routes and the count. */
@Controller('bikes')
export class BikesController extends CountedController(
  CrudController({ entity: 'bike', dto: BikeDto, create: NewBikeDto }),
  'bike',
) {}
