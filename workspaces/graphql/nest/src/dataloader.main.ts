// The DataLoader recipe: one loader per request from the GraphQL context factory.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule.of({ isDataLoader: true }));
