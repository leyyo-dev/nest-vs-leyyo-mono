import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { Role } from './role.enum.ts';
import type { ShopUser } from './shop-user.ts';

/**
 * The credential provider of the package's quick start: verifies the bearer token with the
 * module's `accessToken` settings (key, algorithm, issuer, audience, `typ`) and maps its claims
 * to the user. The shop has no user store; the token carries the roles.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<ShopUser> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  /** The user of the token, its subject and its roles. */
  protected validate({ sub, roles }: JwtClaims): ShopUser | null {
    if (sub === undefined) {
      return null;
    }
    return Array.isArray(roles) ? { sub, roles: roles as readonly Role[] } : { sub };
  }
}
