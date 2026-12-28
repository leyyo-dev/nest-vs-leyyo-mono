// The entry point: the documented default, Apollo and code first, no DataLoader.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule.of({}));
