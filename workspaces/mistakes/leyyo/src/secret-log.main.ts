// Mistake 7: a secret left in a log call.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './secret-log/logins.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
