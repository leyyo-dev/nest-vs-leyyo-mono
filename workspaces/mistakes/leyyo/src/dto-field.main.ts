// Mistake 4: a DTO field with no decorator at all.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './dto-field/reviews.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
