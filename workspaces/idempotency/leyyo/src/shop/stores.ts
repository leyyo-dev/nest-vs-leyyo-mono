import { idempotency } from '@leyyo/caller-idempotency';
import { memoryIdempotencyStore } from '@leyyo/caller-testing';
import { locks } from '@leyyo/lock';
import { memoryLockStore } from '@leyyo/lock-testing';

// Where the answers of the keys are kept and the running calls are held: the memory of this
// process, with the stores of the two test kits (the packages ship no other store that needs no
// database). A service of several pods attaches `recordsIdempotencyStore()` and
// `recordsLockStore()` on its database instead.
idempotency.use(memoryIdempotencyStore());
locks.use(memoryLockStore());
