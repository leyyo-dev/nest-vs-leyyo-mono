// Bodies made to exhaust a server: `POST /orders` with a DTO (`POST /limited/orders` with the size
// decorators of class-validator), open to anyone, and the two test-only routes `GET /test/ping`
// and `GET /test/usage`. `SHOP_BODY_LIMIT` raises the limit of the JSON body parser the way the
// documentation does it, `app.useBodyParser('json', { limit })`.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './dos/app.module.ts';

const limit = process.env['SHOP_BODY_LIMIT'];

await bootstrap(AppModule, (app) => {
  if (limit !== undefined) {
    app.useBodyParser('json', { limit });
  }
});
