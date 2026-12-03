import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The bike is not at the version the client read (409); `current` is the version it is at now. */
@ErrorDef(FQN, { message: 'The bike {{id}} is at version {{current}}, not {{version}}' })
export class StaleBikeError extends ConflictError {}
