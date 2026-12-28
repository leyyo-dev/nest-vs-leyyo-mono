// The entry point: staff pages behind a bearer token, and two global audit interceptors, one
// around the handler (the default) and one around the whole call.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './token-security.ts';
import './staff.controller.ts';
import { lifecycle, pipeline } from '@leyyo/core';
import { callAudit, handlerAudit } from './audit.ts';

pipeline.use(handlerAudit).use(callAudit);

await lifecycle.start();
