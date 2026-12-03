// Mistake 4: a DTO field with no validation decorator.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './dto-field/app.module.ts';

await bootstrap(AppModule);
