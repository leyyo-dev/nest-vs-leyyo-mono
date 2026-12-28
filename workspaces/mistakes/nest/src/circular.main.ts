// Mistake 9: the handler returns an object that points back at itself.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './circular/app.module.ts';

await bootstrap(AppModule);
