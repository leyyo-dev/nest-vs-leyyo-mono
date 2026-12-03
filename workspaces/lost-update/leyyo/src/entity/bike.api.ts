import { HttpApi } from '@leyyo/common-http';
import { EntityApi } from '@leyyo/entity-http';
import { Bike } from './bike.ts';

/** The standard routes of the bike the topic uses: create, read, `PUT`, `PATCH` and `DELETE`. */
@HttpApi('/entity/bikes')
export class BikeApi extends EntityApi(Bike, {
  routes: ['create', 'one', 'replace', 'patch', 'remove'],
}) {}
