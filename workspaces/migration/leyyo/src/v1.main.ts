// The entry point of release 1, the code before the schema change: it still reads `price` and
// `color`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './v1/bikes.controller.ts';
import '@leyyo/sql-migrate';
import { lifecycle } from '@leyyo/core';
import { attachDatabase } from './shop/database.ts';

attachDatabase();

await lifecycle.start();
