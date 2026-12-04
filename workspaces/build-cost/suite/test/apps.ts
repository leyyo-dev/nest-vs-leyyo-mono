import { ShopApps } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The two applications of this topic, `leyyo/` and `nest/` next to `suite/`, with two areas. */
export const apps = new ShopApps(new URL('../..', import.meta.url));
