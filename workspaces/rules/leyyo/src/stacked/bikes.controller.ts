import { rules } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeDto, NewBikeDto } from '../bikes/bike.dto.ts';
import { Counted } from '../crud/counted.rule.ts';
import { Crud } from '../crud/crud.rule.ts';

/** The bikes of the shop on two rules: the five routes and the count. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController extends rules(
  Crud({ entity: 'bike', dto: BikeDto, create: NewBikeDto }),
  Counted({ entity: 'bike' }),
) {}
