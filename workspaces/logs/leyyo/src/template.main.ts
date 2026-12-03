// Prints the Elasticsearch component template of the log fields of both services, for the
// deployment to install: `node dist/template.main.js > leyyo-logs.json`. It loads what the
// services load, so the call fields of their packages are in it, and starts nothing.
import './shop/guard.ts';
import './stock/stock.controller.ts';
import './stock/order-placed.listener.ts';
import './stock/stock-count.scheduler.ts';
import './orders/orders.controller.ts';
import { ecs } from './shop/log-setup.ts';

process.stdout.write(`${JSON.stringify(ecs.buildTemplate())}\n`);
