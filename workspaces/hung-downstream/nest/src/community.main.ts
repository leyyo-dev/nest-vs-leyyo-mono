// The quote desk with the community packages a NestJS team reaches for: axios-retry on the axios
// instance of `HttpService`, and the opossum circuit breaker.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { CommunityModule } from './community.module.ts';

await bootstrap(CommunityModule);
