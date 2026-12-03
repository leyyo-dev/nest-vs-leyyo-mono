// The five mistakes with the service registered; the environment is the run's.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './many/fixed-provider/app.module.ts';

await bootstrap(AppModule);
