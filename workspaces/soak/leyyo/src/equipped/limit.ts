import { pipeline, registry } from '@leyyo/core';
import { CallerIp } from '@leyyo/caller-ip';
import { RateLimit } from '@leyyo/caller-limit';

// The limit of every call, counted by the caller's IP address, with `CALLER_LIMIT_*` (100 calls
// in 60 seconds by default). Imported before the handlers, so their chains are compiled with it.
pipeline.use(registry.get(CallerIp));
pipeline.use(registry.get(RateLimit));
