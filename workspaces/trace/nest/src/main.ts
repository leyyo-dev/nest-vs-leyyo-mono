// The checkout with the default logger and exception filter; `SHOP_LOG_JSON=true` turns on the
// JSON output of the built-in logger, as the "Logger" page of the docs shows for production.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { AppModule } from './plain/app.module.ts';

await bootstrap(AppModule, (app) => {
  if (process.env['SHOP_LOG_JSON'] === 'true') {
    app.useLogger(new ConsoleLogger({ json: true }));
  }
});
