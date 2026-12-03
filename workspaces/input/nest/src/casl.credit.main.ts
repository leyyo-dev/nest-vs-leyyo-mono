// Later: `creditCents` joined the DTO of the CASL variant; the ability was not touched.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './credit/casl/app.module.ts';

await bootstrap(AppModule);
