// Mistake 6 with a Joi schema instead of `class-validator`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './env-joi/app.module.ts';

await bootstrap(AppModule);
