// Service B as the documentation tells a team: the same middleware over HTTP, the metadata of the
// call over gRPC, and the context handed down to the service that publishes the event.
import { bootstrapStock } from './shop/bootstrap-stock.ts';
import { StockModule } from './hand/stock.module.ts';

await bootstrapStock(StockModule);
