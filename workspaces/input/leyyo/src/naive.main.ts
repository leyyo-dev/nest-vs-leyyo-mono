// The naive handler: `PATCH /customers/:id` writes every field of its DTO, `role` included.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './naive/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
