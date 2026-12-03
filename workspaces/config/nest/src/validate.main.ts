// One entry point per row: `ConfigModule.forRoot` with this form of checking the environment.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './validate/app.module.ts';

await bootstrap(AppModule);
