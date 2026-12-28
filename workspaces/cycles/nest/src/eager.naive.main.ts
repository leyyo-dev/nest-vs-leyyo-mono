// Case 5 without the import cycle: each service takes the other by a token and an interface, in
// its constructor, with no `forwardRef()`. Only the container can see this cycle.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './eager/naive/app.module.ts';

await bootstrap(AppModule);
