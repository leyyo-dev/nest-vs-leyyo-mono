// The quote desk of the shop on the Express adapter, the default of NestJS, with what NestJS and
// its documentation give for a slow service: `HttpService` of `@nestjs/axios` and rxjs.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
