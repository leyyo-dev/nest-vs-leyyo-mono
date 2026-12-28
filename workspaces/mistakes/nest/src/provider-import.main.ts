// Mistake 1, the other form: the service is registered in a module the controller's module does not import.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './provider-import/app.module.ts';

await bootstrap(AppModule);
