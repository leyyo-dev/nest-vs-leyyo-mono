import { HttpApi } from '@leyyo/common-http';
import { EntityApi } from '@leyyo/entity-http';
import { Bike } from './bike.ts';

/** The writes of the same bikes for clients that must name the revision they read. */
@HttpApi('/strict/bikes')
export class StrictBikeApi extends EntityApi(Bike, {
  routes: ['replace', 'patch', 'remove'],
  requireRevision: true,
}) {}
