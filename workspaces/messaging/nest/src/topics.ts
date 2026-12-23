// The topics of the shop's events; the scenario suite gives each run topics of its own
// (`SAMPLE_TOPIC_DOMAIN`).
const domain = process.env['SAMPLE_TOPIC_DOMAIN'] ?? 'shop';

/** An order was placed: the stock handler takes the bikes off the shelf. */
export const ORDER_PLACED = `${domain}.order-placed`;
/** A repair was booked: the workshop handler plans it; a repair id `fail-*` always fails. */
export const REPAIR_BOOKED = `${domain}.repair-booked`;
/**
 * A shelf was counted: the count handler books it; a count id `fail-*` always fails. Published to
 * two partitions by the suite (nvl-t993).
 */
export const SHELF_COUNTED = `${domain}.shelf-counted`;
