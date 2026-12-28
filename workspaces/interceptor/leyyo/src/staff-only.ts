import { AUTH_CLAIMS, defineCheck, ForbiddenError } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

const staffOnlyDef = defineCheck({
  fqn: FQN.of('StaffOnly'),
  contexts: ['http'],
  failure: ForbiddenError,
});
staffOnlyDef.setCallback((ctx) => ctx.find(AUTH_CLAIMS)?.['sub'] === 'staff');

/** Lets only the staff through: 403 for an authenticated customer. */
export const StaffOnly = staffOnlyDef.factory(() => staffOnlyDef.decorate());
