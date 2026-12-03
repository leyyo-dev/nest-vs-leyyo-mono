import { registerAs } from '@nestjs/config';

/** The config of the shop, as a configuration namespace of the "Configuration" page. */
export const shopConfig = registerAs('shop', () => ({
  currency: process.env['SHOP_CURRENCY'] ?? 'EUR',
}));
