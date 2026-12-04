// A mistake a team can make in the metrics it writes: the address of the request as the `route`
// label instead of the route template. The series then grow with every address ever asked for.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { RawLabelModule } from './raw-label/raw-label.module.ts';

await bootstrap(RawLabelModule);
