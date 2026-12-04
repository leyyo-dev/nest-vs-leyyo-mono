// The shop as a team runs it in production, on Express: the rate limit of the documentation and
// a `/metrics` endpoint. With `TRUST_PROXY` set, the `trust proxy` option of Express, as the
// Proxies section of `@nestjs/throttler` tells, so the limit counts the caller behind the proxy.
import type { NestExpressApplication } from '@nestjs/platform-express';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { EquippedModule } from './equipped/equipped.module.ts';

await bootstrap(EquippedModule, (app) => {
  const trustProxy = process.env['TRUST_PROXY'];
  if (trustProxy !== undefined) {
    (app as NestExpressApplication).set('trust proxy', trustProxy);
  }
});
