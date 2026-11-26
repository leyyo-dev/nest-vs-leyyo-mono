// A controller asks for its mailer by an interface.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { InterfaceReceiptsModule } from './interface.module.ts';

await bootstrap(InterfaceReceiptsModule);
