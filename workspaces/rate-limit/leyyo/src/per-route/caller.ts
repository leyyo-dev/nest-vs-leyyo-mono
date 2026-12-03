import { pipeline, registry } from '@leyyo/core';
import { CallerIp } from '@leyyo/caller-ip';

// The IP address the limits of the routes count by, read once for every call.
pipeline.use(registry.get(CallerIp));
