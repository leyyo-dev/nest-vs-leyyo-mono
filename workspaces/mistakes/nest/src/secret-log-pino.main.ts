// Mistake 7 with nestjs-pino as the logger of the application.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { Logger } from 'nestjs-pino';
import { AppModule } from './secret-log-pino/app.module.ts';

await bootstrap(AppModule, (app) => {
  app.useLogger(app.get(Logger));
});
