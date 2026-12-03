// The entry point: `npm start` (`node dist/main.js`), with the documented default setup.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
