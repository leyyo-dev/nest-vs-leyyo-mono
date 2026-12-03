// `color` added everywhere, but in `NewBikeDto` without its `@Field`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './forgot-field/server/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
