import { Injectable, OnBootstrap } from '@leyyo/core';
import { ShopSecurityProvider } from './shop-security.provider.ts';

/** Who signs the tokens of the shop. */
export const TOKEN_ISSUER = 'https://id.velo.example';
/** Whom the tokens of the shop are for. */
export const TOKEN_AUDIENCE = 'velo-shop';

/** Attaches the security of the shop at every start; the key is `SECURITY_JWT_SECRET`. */
@Injectable()
export class ShopSecuritySetup {
  /** Attaches the provider before the handlers are compiled. */
  @OnBootstrap()
  attach(): void {
    ShopSecurityProvider.create()
      .jwt({ issuers: [TOKEN_ISSUER], audiences: [TOKEN_AUDIENCE] })
      .attach();
  }
}
