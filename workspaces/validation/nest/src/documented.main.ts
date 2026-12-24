// The entry point of the A7 row written as documented: `node dist/documented.main.js`, the same
// setup as `main.ts` (the global `ValidationPipe({ whitelist: true, transform: true })`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DocumentedModule } from './documented/app.module.ts';

await bootstrap(DocumentedModule);
