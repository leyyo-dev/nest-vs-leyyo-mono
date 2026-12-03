// Mistake 1: the method decorator `@Report` on a class.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './on-class/app.module.ts';

await bootstrap(AppModule);
