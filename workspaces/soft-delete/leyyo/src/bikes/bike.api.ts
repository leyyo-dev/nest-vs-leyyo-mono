import { HttpApi } from '@leyyo/common-http';
import { EntityApi } from '@leyyo/entity-http';
import { Bike } from './bike.ts';

/** The routes of the bikes the shop serves: the list and filter, create, read, patch, delete and recover. */
@HttpApi('/bikes')
export class BikeApi extends EntityApi(Bike, {
  routes: ['filter', 'list', 'create', 'one', 'patch', 'remove', 'recover'],
}) {}
