import { registerAs } from '@nestjs/config';

/** The config of the shop, as a configuration namespace of the "Configuration" page. */
export const shopConfig = registerAs('shop', () => ({
  isPreview: process.env['SHOP_IS_PREVIEW'] === 'true',
  pageSize: parseInt(process.env['SHOP_PAGE_SIZE'] ?? '', 10) || 20,
  cacheTtlMs: parseInt(process.env['SHOP_CACHE_TTL_MS'] ?? '', 10) || 60_000,
  dbPassword: process.env['SHOP_DB_PASSWORD'],
  supplierKey: process.env['SHOP_SUPPLIER_KEY'],
  // Added to the namespace only: no schema of the rows asks for it, the step that can be forgotten.
  mailKey: process.env['SHOP_MAIL_KEY'],
}));
