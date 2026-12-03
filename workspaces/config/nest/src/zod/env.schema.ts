import { z } from 'zod';

/** What the shop needs from the environment, as a zod schema: the community row. */
export const envSchema = z.object({
  SHOP_PORT: z.coerce.number().int().min(1).max(65535).default(7262),
  SHOP_IS_PREVIEW: z.stringbool().default(false),
  SHOP_PAGE_SIZE: z.coerce.number().int().default(20),
  SHOP_CURRENCY: z.enum(['EUR', 'TRY']).default('EUR'),
  SHOP_SUPPLIER_URL: z.url(),
  SHOP_CACHE_TTL_MS: z.coerce.number().int().default(60_000),
  SHOP_DB_PASSWORD: z.string().min(1),
  SHOP_SUPPLIER_KEY: z.string().regex(/-key$/),
});

/** The environment after the check, for `ConfigService<Env, true>`. */
export type Env = z.infer<typeof envSchema>;
