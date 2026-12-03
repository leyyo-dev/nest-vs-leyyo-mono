// The topic of the shop's event; the scenario suite gives each run a topic of its own
// (`SAMPLE_TOPIC_DOMAIN`).
const domain = process.env['SAMPLE_TOPIC_DOMAIN'] ?? 'shop';

/** An order was placed: the stock service takes the bikes off the shelf. */
export const ORDER_PLACED = `${domain}.order-placed`;

/** The Kafka brokers, the same key as the Leyyo half reads (`h1:9092;h2:9092`). */
export const KAFKA_BROKERS = (process.env['BROKER_KAFKA_BROKERS'] ?? 'localhost:39095').split(';');
