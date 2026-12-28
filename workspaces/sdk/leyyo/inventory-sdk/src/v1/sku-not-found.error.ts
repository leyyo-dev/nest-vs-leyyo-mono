import { ErrorDef, NotFoundError } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** The shop has no article of the SKU; `sku` in its params. */
@ErrorDef(FQN, { message: 'Article {{sku}} is not sold here' })
export class SkuNotFoundError extends NotFoundError {}
