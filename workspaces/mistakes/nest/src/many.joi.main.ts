// The five mistakes with a Joi schema for the environment.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './many/joi/app.module.ts';

await bootstrap(AppModule);
