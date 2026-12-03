import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** The maker called the bike back, so none is sold; `bikeId` in its params. A 409, as `OutOfStockError`. */
@ErrorDef(FQN, { message: 'Bike {{bikeId}} is recalled by its maker' })
export class BikeRecalledError extends ConflictError {}
