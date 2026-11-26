import { AUTH_CLAIMS, CALL_REQUEST, ROLES } from '@leyyo/core';
import { CredentialsInvalidError, PlainSecurityProvider } from '@leyyo/security';

/** The tokens the sample accepts, and who each one is. */
const TOKENS: Readonly<Record<string, string>> = {
  'customer-token': 'customer',
  'staff-token': 'staff',
};

// The security of the application, attached when the entry point imports this module: one bearer
// scheme over two fixed tokens, the caller's role is its name. A call without a token answers 401;
// a token that is not one of them, the scheme's error.
PlainSecurityProvider.create()
  .security({
    defaultSchemes: ['bearer'],
    schemes: {
      bearer: {
        extract: (ctx) =>
          /^Bearer (.+)$/.exec(ctx.find(CALL_REQUEST)?.headers['authorization'] ?? '')?.[1],
        verify: (token, ctx) => {
          const sub = TOKENS[token];
          if (sub === undefined) {
            throw new CredentialsInvalidError();
          }
          ctx.set(AUTH_CLAIMS, { sub });
          ctx.set(ROLES, [sub]);
        },
        challenge: () => 'Bearer',
      },
    },
  })
  .attach();
