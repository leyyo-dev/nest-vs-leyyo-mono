import { registry } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The definition of `@Roles`; `@AdminOnly` is an alias of it. */
export const rolesDef = registry.define<readonly string[], 'class' | 'method'>({
  fqn: FQN.of('Roles'),
  targets: ['class', 'method'],
});

/** The roles that may call a class or a method. */
export const Roles = rolesDef.factory((...roles: readonly string[]) => rolesDef.decorate(roles));
