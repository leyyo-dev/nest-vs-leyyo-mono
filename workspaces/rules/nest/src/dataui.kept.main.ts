// The community row with one different rule: rentals are never deleted.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './dataui-kept/app.module.ts';

await bootstrap(AppModule);
