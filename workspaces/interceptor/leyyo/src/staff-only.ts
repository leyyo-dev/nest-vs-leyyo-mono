import { AUTH_CLAIMS, defineCheck, ForbiddenError } from '@leyyo/core';

const staffOnlyDef = defineCheck({
  fqn: 'velo.shop.StaffOnly',
  contexts: ['http'],
  failure: ForbiddenError,
});
staffOnlyDef.setCallback((ctx) => ctx.find(AUTH_CLAIMS)?.['sub'] === 'staff');

/** Lets only the staff through: 403 for an authenticated customer. */
export const StaffOnly = staffOnlyDef.factory(() => staffOnlyDef.decorate());
