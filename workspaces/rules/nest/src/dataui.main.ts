// The community row: `@dataui/crud` gives the routes, the application a service over its store.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './dataui/app.module.ts';

await bootstrap(AppModule);
