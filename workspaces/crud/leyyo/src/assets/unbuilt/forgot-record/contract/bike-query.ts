import { Fqn } from '@leyyo/core';
import { PageQuery } from '@leyyo/common-http';
import { FQN } from '../../../../shop/namespace.ts';

/** The search of the bikes: paging. */
@Fqn(FQN)
export class BikeQuery extends PageQuery {}
