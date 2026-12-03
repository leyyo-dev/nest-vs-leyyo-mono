import { ErrorDef, NotFoundError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The shop has no bike of the SKU; `sku` in its params. */
@ErrorDef(FQN, { message: 'Bike {{sku}} is not sold here' })
export class SkuNotFoundError extends NotFoundError {}
