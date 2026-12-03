import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeDto, NewBikeDto } from './bike.dto.ts';
import { Crud } from '../crud/crud.rule.ts';

/** The bikes of the shop. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController extends Crud({
  entity: 'bike',
  dto: BikeDto,
  create: NewBikeDto,
}) {}
