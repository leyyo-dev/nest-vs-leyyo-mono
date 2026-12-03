// Later: `creditCents` joined the profile DTO of the second-dto variant, not the admin one.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './credit/second-dto/app.module.ts';

await bootstrap(AppModule);
