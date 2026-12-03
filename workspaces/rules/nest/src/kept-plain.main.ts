// The same shop with one handler of the mixin overridden as a plain TypeScript override.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './kept-plain/app.module.ts';

await bootstrap(AppModule);
