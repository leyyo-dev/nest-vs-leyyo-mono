// The mixin as a team writes it first: bodies typed by type parameters, checked by the global pipe.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './naive/app.module.ts';

await bootstrap(AppModule);
