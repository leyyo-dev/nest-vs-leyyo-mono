import { registerAs } from '@nestjs/config';

/** The store of the shop, as a configuration namespace of the "Configuration" page. */
export const storeConfig = registerAs('store', () => ({
  host: process.env['STORE_HOST'] ?? 'db.velo.example',
  poolSize: parseInt(process.env['STORE_POOL_SIZE'] ?? '5', 10),
  dbPassword: process.env['STORE_DB_PASSWORD'] ?? '',
  apiKey: process.env['STORE_API_KEY'] ?? '',
}));
