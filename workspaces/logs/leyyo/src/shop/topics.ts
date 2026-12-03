// The topic of the shop's event. A decorator's argument is read when its module loads, before any
// config, so the domain comes from the environment here: the scenario suite gives each run a topic
// of its own (`SAMPLE_TOPIC_DOMAIN`).
const domain = process.env['SAMPLE_TOPIC_DOMAIN'] ?? 'shop';

/** An order was placed: the stock service takes the bikes off the shelf. */
export const ORDER_PLACED = `${domain}.order-placed`;
