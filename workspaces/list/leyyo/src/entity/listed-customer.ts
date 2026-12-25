import { Field } from '@leyyo/core';
import { Entity, Filterable, Sortable } from '@leyyo/entity';
import { FQN } from '../shop/namespace.ts';
import { CustomerPlace } from './customer-place.ts';

/**
 * A customer as an entity of `@leyyo/entity`: the fields of the list, with `@Filterable` and
 * `@Sortable` on the ones the list may filter and sort by; `email` is answered, not filtered.
 * `passwordHash` and `internalNote` are not fields of it; the ids are given, `customer-01` on (nvl-t1134).
 */
@Entity(FQN.of('ListedCustomer'))
export class ListedCustomer {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  @Filterable()
  @Sortable()
  givenName!: string;
  @Field('leyyo.core.PlainText')
  email!: string;
  @Field(CustomerPlace)
  @Filterable()
  address!: CustomerPlace;
  @Field('leyyo.core.Integer')
  @Filterable()
  @Sortable()
  points!: number;
  @Field('boolean')
  @Filterable()
  isMember!: boolean;
  @Field('leyyo.core.PlainText')
  @Filterable()
  @Sortable()
  joinedAt!: string;
}
