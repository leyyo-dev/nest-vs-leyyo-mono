import { AUTH_CLAIMS, CALL_REQUEST } from '@leyyo/core';
import { PlainSecurityProvider } from '@leyyo/security';

// An entity controller carries `@Authenticate()` on its ref routes, so the application needs a
// security provider to start, also when it serves none of them. The stand-in for a token: the
// `User-Id` header names the caller.
PlainSecurityProvider.create()
  .security({
    defaultSchemes: ['user'],
    schemes: {
      user: {
        extract: (ctx) => ctx.find(CALL_REQUEST)?.headers['user-id'],
        verify: (user, ctx) => {
          ctx.set(AUTH_CLAIMS, { sub: user });
        },
        challenge: () => 'User',
      },
    },
  })
  .attach();
