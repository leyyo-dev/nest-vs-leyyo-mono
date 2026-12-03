// The checkout with the built-in JSON logger, nestjs-cls for the id of the call, and a filter and
// an interceptor of the application: what it takes to have the id, the handler and the route in
// the line of a 500 and the id in its answer.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { AppModule } from './cls/app.module.ts';

await bootstrap(AppModule, (app) => {
  app.useLogger(new ConsoleLogger({ json: true }));
});
