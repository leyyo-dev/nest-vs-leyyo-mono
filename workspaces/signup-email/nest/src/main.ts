// The entry point: `POST /customers` writes the customer and an outbox message in one
// transaction and answers; the relay of the same image hands the message to the handler, which
// renders the welcome e-mail in the customer's language and sends it by SMTP. `@nestjs/mail`,
// `@nestjs/i18n` and `@nestjs/outbox` on PostgreSQL (`SQL_POSTGRES_*`), as the Mail chapter of the
// documentation sets them up. A web pod that only adds messages runs it with `OUTBOX_RELAY=off`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
