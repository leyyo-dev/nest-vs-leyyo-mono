import { ShopApps } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The two applications of this topic, `leyyo/` and `nest/` next to `suite/`. */
export const apps = new ShopApps(new URL('../..', import.meta.url));

/**
 * The NestJS application on `@nestjs/authentication`, the official package, `official/nest/`: a
 * workspace of its own, so the other NestJS rows keep their dependencies.
 */
export const official = new ShopApps(new URL('../../official/', import.meta.url));
