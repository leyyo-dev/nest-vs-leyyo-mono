/** Reads the page size while the module loads, before `ConfigModule` has read the `.env` file. */
const PAGE_SIZE = process.env['SHOP_PAGE_SIZE'];

console.log(`read at import: ${typeof PAGE_SIZE}:${JSON.stringify(PAGE_SIZE)}`);
