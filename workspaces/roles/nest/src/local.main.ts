// The entry point of the row "per controller": the guards bound with `@UseGuards`, as the guards
// chapter first shows them, and a controller added later without them.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { LocalAppModule } from './local/app.module.ts';

await bootstrap(LocalAppModule);
