// The check in the handler: one DTO, and an `if` on `role` before the write.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './handler-check/app.module.ts';

await bootstrap(AppModule);
