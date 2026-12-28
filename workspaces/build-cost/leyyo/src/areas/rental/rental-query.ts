import { Fqn } from '@leyyo/core';
import { PageQuery } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';

/** The search of the rentals: paging. */
@Fqn(FQN)
export class RentalQuery extends PageQuery {}
