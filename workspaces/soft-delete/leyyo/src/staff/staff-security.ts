import { AUTH_CLAIMS, CALL_REQUEST, PERMISSIONS } from '@leyyo/core';
import { PlainSecurityProvider } from '@leyyo/security';

// The security of the entry point that serves the trash to the staff: the `User-Id` header names
// the caller, a stand-in for a token, and `staff` holds the permission `velo.shop.Bike:trash`
// that `GET /bikes/trash` asks for. The routes stay `@Public()`: a call without the header passes
// as before, with no permission.
PlainSecurityProvider.create()
  .security({
    defaultSchemes: ['user'],
    schemes: {
      user: {
        extract: (ctx) => ctx.find(CALL_REQUEST)?.headers['user-id'],
        verify: (user, ctx) => {
          ctx.set(AUTH_CLAIMS, { sub: user });
          ctx.set(PERMISSIONS, user === 'staff' ? ['velo.shop.Bike:trash'] : []);
        },
      },
    },
  })
  .attach();
