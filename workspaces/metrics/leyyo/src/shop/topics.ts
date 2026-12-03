// The topic of the shop's events. A decorator's argument is read when its module loads, before
// any config, so the domain comes from the environment here: the scenario suite gives each run a
// topic of its own (`SHOP_TOPIC_DOMAIN`).
const domain = process.env['SHOP_TOPIC_DOMAIN'] ?? 'nvl-metrics';

/** An order was placed: the stock listener takes the bikes off the shelf. */
export const ORDER_PLACED = `${domain}.order-placed`;
