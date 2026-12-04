import { EntityController } from '@leyyo/entity-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Bike } from './bike.ts';
import { StrictBikeApi } from './strict-bike.api.ts';

/** Serves `StrictBikeApi` from the repository of the entity row. */
@Controller()
@Public()
export class StrictBikeController extends EntityController(StrictBikeApi, Bike) {}
