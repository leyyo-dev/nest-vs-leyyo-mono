// Mistake 1: the controller takes a service that was never registered.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './provider/app.module.ts';

await bootstrap(AppModule);
