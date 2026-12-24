// The entry point of the row on the official packages: `@nestjs/authentication` and
// `@nestjs/authorization` for every route, the current user from `AuthenticationContext`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
