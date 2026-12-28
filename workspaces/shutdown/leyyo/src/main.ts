// The entry point: a slow report (2 s), stopped with SIGTERM while it runs. Nothing is added for
// the shutdown: Leyyo's lifecycle takes the signal and drains on its own.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './slow.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
