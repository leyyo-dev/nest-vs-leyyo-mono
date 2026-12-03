import { AUTH_CLAIMS, type HandlerContext } from '@leyyo/core';
import { claimTexts, type CallerGrants } from '@leyyo/security';
import { JwtSecurityProvider, JwtSecuritySetup } from '@leyyo/security-jwt';

/**
 * The security of the shop: the `jwt` scheme of `@leyyo/security-jwt`, and the roles of the caller
 * taken from the `roles` claim of the verified token. A shop with an IAM would ask it here instead.
 */
export class ShopSecurityProvider extends JwtSecurityProvider {
  /** The setup of the shop's provider. */
  static override create(name?: string): JwtSecuritySetup<ShopSecurityProvider> {
    return new JwtSecuritySetup(name, (o, n) => new ShopSecurityProvider(n, o, 'shop'));
  }

  /** The roles of the caller: the `roles` claim of its token. */
  override loadPermissions(ctx: HandlerContext): CallerGrants {
    return { roles: claimTexts.of(ctx.find(AUTH_CLAIMS)?.['roles']) };
  }
}
