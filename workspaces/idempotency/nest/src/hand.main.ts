// The entry point of the row "written by hand": the same routes behind an interceptor of the
// application, with no idempotency package.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { HandAppModule } from './hand/app.module.ts';

await bootstrap(HandAppModule);
