// The same shop with one different rule: rentals are never deleted, customers' emails in lowercase.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './kept/app.module.ts';

await bootstrap(AppModule);
