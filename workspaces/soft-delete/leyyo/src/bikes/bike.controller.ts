import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EntityController } from '@leyyo/entity-http';
import { BikeApi } from './bike.api.ts';
import { Bike } from './bike.ts';

/** The bikes over HTTP, every route from the entity's repository. */
@Controller()
@Public()
export class BikeController extends EntityController(BikeApi, Bike) {}
