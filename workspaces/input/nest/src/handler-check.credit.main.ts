// Later: `creditCents` joined the DTO of the handler-check variant; the `if` was not touched.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './credit/handler-check/app.module.ts';

await bootstrap(AppModule);
