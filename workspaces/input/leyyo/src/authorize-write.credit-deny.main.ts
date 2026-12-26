// Later: `creditCents` joined the DTO of the authorize-write variant, without a field rule, in a
// class that denies the fields without one (nvl-1017).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './credit-deny/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
