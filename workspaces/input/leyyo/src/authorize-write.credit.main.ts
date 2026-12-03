// Later: `creditCents` joined the DTO of the authorize-write variant, without a field rule.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './credit/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
