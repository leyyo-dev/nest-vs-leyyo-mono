// A value read from `process.env` at import time, before `ConfigModule` has read the `.env` file.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './early/app.module.ts';

await bootstrap(AppModule);
