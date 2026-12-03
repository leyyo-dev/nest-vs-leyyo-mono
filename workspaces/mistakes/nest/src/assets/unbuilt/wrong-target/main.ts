// Mistake 2: a method decorator (`@Get`) on the class.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
