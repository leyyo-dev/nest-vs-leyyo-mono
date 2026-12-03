// Mistake 4, the target: `@AdminOnly`, meant for methods only, on a class.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './alias-target/app.module.ts';

await bootstrap(AppModule);
