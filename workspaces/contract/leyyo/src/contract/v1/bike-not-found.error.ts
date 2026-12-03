import { ErrorDef, NotFoundError } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** The shop has no bike of the id; `bikeId` in its params. */
@ErrorDef(FQN, { message: 'Bike {{bikeId}} is not sold here' })
export class BikeNotFoundError extends NotFoundError {}
