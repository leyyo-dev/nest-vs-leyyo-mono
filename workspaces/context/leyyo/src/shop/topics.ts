// The topic of the stock's event. A decorator's argument is read when its module loads, before any
// config, so the domain comes from the environment here: the scenario suite gives each run a
// topic of its own (`SAMPLE_TOPIC_DOMAIN`).
const domain = process.env['SAMPLE_TOPIC_DOMAIN'] ?? 'stock';

/** Bikes were held back for an order. */
export const STOCK_RESERVED = `${domain}.stock-reserved`;
