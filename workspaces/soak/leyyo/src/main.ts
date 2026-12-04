// The entry point: the small shop API (a list, a read, a validated write) and nothing else.
import './shop.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
