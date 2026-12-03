import {
  AbilityBuilder,
  createMongoAbility,
  type ExtractSubjectType,
  type InferSubjects,
  type MongoAbility,
} from '@casl/ability';
import { Injectable } from '@nestjs/common';
import { Customer } from '../shop/customer.ts';
import type { Caller } from '../shop/token.guard.ts';

type Subjects = InferSubjects<typeof Customer> | 'all';

/** What a caller may do, as the CASL chapter of the documentation types it. */
export type AppAbility = MongoAbility<['manage' | 'update', Subjects]>;

/** The ability factory of the documentation's CASL chapter, with the fields a caller may write. */
@Injectable()
export class CaslAbilityFactory {
  /** An admin manages everything; a customer updates the name and the email of its own profile. */
  createForUser(user: Caller): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
    if (user.role === 'admin') {
      can('manage', 'all');
    } else {
      can('update', Customer, ['name', 'email'], { id: user.id });
    }
    return build({
      detectSubjectType: (item) => item.constructor as ExtractSubjectType<Subjects>,
    });
  }
}
