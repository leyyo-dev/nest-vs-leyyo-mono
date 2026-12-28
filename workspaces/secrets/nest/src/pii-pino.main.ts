// Personal data with nestjs-pino as the logger of the application, as its README sets it up.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { Logger, LoggerErrorInterceptor } from 'nestjs-pino';
import { AppModule } from './pii-pino/app.module.ts';

await bootstrap(AppModule, (app) => {
  app.useLogger(app.get(Logger));
  app.useGlobalInterceptors(new LoggerErrorInterceptor());
});
