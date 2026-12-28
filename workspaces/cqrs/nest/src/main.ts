// The entry point: the workshop publishes a booked repair on the event bus of `@nestjs/cqrs`; one
// of its two handlers always fails.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { RepairsModule } from './repairs.controller.ts';

await bootstrap(RepairsModule);
