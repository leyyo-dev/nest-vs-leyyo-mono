// The shop as the NestJS documentation builds it: the built-in logger, @nestjs/config and
// nestjs-i18n, with the route that sets the levels of the logger while it runs.
import { AppModule } from './app.module.ts';
import { start } from './shop/start.ts';

await start(AppModule);
