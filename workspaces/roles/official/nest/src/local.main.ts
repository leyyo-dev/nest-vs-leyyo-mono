// The entry point of the official packages with the rules per controller (`globalGuard: false`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { LocalAppModule } from './app.module.ts';

await bootstrap(LocalAppModule);
