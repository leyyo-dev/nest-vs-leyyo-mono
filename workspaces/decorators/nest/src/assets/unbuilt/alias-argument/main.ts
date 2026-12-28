// Mistake 4, the argument: `@AdminOnly(['clerk'])`, a role the decorator fixed to `admin`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
