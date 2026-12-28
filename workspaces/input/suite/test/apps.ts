import { ShopApps } from '@leyyo/vs-nest-shared/testing';

/** The two applications of this topic, `leyyo/` and `nest/` next to `suite/`. */
export const apps = new ShopApps(new URL('../..', import.meta.url));
