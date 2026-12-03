import { ShopApps } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The two applications of this topic, `leyyo/` and `nest/` next to `suite/`. */
export const apps = new ShopApps(new URL('../..', import.meta.url));

/**
 * The NestJS application on @nestjs/i18n, `official/nest/`: a workspace of its own, since the
 * package asks for class-validator 0.14 and the other NestJS rows run on 0.15.
 */
export const official = new ShopApps(new URL('../../official/', import.meta.url));
