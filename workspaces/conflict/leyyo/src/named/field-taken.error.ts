import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A value that must be unique is taken (409); `field` is the property a front end shows it under. */
@ErrorDef(FQN, { message: 'The {{field}} of the {{entity}} is taken' })
export class FieldTakenError extends ConflictError {}
