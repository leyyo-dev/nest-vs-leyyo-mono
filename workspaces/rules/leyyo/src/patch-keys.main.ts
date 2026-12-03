// What a handler gets for a partial `PATCH` body, and how the API document shows its two inputs.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './patch-keys/patch-keys.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
