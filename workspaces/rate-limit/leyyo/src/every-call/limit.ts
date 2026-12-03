import { pipeline, registry } from '@leyyo/core';
import { CallerIp } from '@leyyo/caller-ip';
import { RateLimit, rateLimiter } from '@leyyo/caller-limit';

// The limit of every call, whatever its transport: 5 calls in 10 seconds per caller, counted by
// its IP address. Imported before the handlers, so their chains are compiled with it.
rateLimiter.settings.configure({ points: 5, windowMs: 10_000 });
pipeline.use(registry.get(CallerIp));
pipeline.use(registry.get(RateLimit));
