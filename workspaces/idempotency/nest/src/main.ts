// The entry point of the row "as documented": `@nestjs/idempotency`, `@Idempotent()` on
// `POST /charges`, `/payments` and `/refunds`, the records in its default in-memory store.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './official/app.module.ts';

await bootstrap(AppModule);
