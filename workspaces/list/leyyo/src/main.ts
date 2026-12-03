// The customer list of the shop: `GET /customers` and `POST /customers/filter`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './customers/customer.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
