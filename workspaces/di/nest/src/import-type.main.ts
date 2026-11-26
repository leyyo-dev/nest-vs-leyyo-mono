// A controller asks for its mailer by a class imported with `import type`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { TypeOnlyReceiptsModule } from './import-type.module.ts';

await bootstrap(TypeOnlyReceiptsModule);
