// The DataLoader recipe: one loader per request from the GraphQL context factory.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule.of({ isDataLoader: true }));
