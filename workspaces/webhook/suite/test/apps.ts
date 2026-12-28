import { ShopApps } from '@leyyo/vs-nest-shared/testing';

/** The two applications of this topic, `leyyo/` and `nest/` next to `suite/`. */
export const apps = new ShopApps(new URL('../..', import.meta.url));

/** The NestJS application on `@nestjs/webhooks`, the official package: `official/nest/`. */
export const official = new ShopApps(new URL('../../official/', import.meta.url));
