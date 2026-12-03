// The shop on nestjs-pino, with the route its README shows for changing the level while running.
import { Logger } from 'nestjs-pino';
import { PinoAppModule } from './pino/app.module.ts';
import { start } from './shop/start.ts';

await start(PinoAppModule, (app) => {
  app.useLogger(app.get(Logger));
});
