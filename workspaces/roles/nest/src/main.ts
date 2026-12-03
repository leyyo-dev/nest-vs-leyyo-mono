// The entry point of the documented row: the guards of the authentication and authorization
// chapters for every route, the current user from the request-scoped `REQUEST` provider.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './scoped/app.module.ts';

await bootstrap(AppModule);
