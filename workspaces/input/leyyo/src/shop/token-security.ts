import { AUTH_CLAIMS, CALL_REQUEST, ROLES } from '@leyyo/core';
import { CredentialsInvalidError, PlainSecurityProvider } from '@leyyo/security';

/** The tokens the sample accepts: who each one is and the one role it has. */
const TOKENS: Readonly<Record<string, { readonly sub: string; readonly role: string }>> = {
  'customer-token': { sub: 'c-1', role: 'customer' },
  'admin-token': { sub: 'a-1', role: 'admin' },
};

// The stand-in for "who is calling", attached when the entry point imports this module: one bearer
// scheme over two fixed tokens. A call without a token answers 401; a token that is not one of
// them, the scheme's error. The Nest application reads the same two tokens in its `TokenGuard`.
PlainSecurityProvider.create()
  .security({
    defaultSchemes: ['bearer'],
    schemes: {
      bearer: {
        extract: (ctx) =>
          /^Bearer (.+)$/.exec(ctx.find(CALL_REQUEST)?.headers['authorization'] ?? '')?.[1],
        verify: (token, ctx) => {
          const caller = TOKENS[token];
          if (caller === undefined) {
            throw new CredentialsInvalidError();
          }
          ctx.set(AUTH_CLAIMS, { sub: caller.sub });
          ctx.set(ROLES, [caller.role]);
        },
        challenge: () => 'Bearer',
      },
    },
  })
  .attach();
