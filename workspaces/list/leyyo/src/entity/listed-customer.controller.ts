import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EntityController } from '@leyyo/entity-http';
import { ListedCustomerApi } from './listed-customer.api.ts';
import { ListedCustomer } from './listed-customer.ts';

/** The list over HTTP, its two routes from the entity's repository. */
@Controller()
@Public()
export class ListedCustomerController extends EntityController(ListedCustomerApi, ListedCustomer) {}
