import { AUTH_CLAIMS, type HandlerContext } from '@leyyo/core';
import type { CallerGrants } from '@leyyo/security';
import { JwtSecurityProvider, JwtSecuritySetup } from '@leyyo/security-jwt';

/**
 * The security provider of the shop: the `jwt` scheme, and the roles of the caller for
 * `@LoadPermissions`. A real shop asks its IAM here; the sample reads the `roles` claim of the
 * verified token, as the NestJS side reads `request.user.roles`.
 */
export class ShopSecurityProvider extends JwtSecurityProvider {
  /** The setup of the shop's provider. */
  static override create(name?: string): JwtSecuritySetup<ShopSecurityProvider> {
    return new JwtSecuritySetup(name, (o, n) => new ShopSecurityProvider(n, o, 'velo'));
  }

  /** The roles of the caller, from the `roles` claim. */
  override loadPermissions(ctx: HandlerContext): CallerGrants {
    const roles = ctx.find(AUTH_CLAIMS)?.['roles'];
    return { roles: Array.isArray(roles) ? roles.filter((r) => typeof r === 'string') : [] };
  }
}
