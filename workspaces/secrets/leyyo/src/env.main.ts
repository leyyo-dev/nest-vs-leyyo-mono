// Secrets of the environment: `STORE_DB_PASSWORD` and `STORE_API_KEY` are `@Secret` fields of `StoreConfig`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './env/startup-log.service.ts';
import './env/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
