// The quote desk of the shop on the Express adapter with `@nestjs/resilience`, the official
// package of NestJS for retries, time limits and circuit breakers, as its documentation uses it:
// presets in `ResilienceModule.forRoot`, run as policies inside the client of the warehouse.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
