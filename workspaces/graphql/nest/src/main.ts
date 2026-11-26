// The entry point: the documented default, Apollo and code first, no DataLoader.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule.of({}));
