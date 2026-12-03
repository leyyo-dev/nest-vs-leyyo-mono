// The entry point: the bikes on PostgreSQL through TypeORM and the probes of `@nestjs/terminus`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
