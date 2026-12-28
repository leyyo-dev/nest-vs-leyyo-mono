// The entry point: a job every two seconds (`@nestjs/schedule`). Every replica runs this entry.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { StockCountModule } from './stock-count.service.ts';

await bootstrap(StockCountModule);
