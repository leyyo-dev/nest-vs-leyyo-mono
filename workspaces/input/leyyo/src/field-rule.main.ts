// The field rule alone: `@CanUpdate({ role: ['admin'] })` on `role` of the DTO, the naive handler.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './field-rule/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
