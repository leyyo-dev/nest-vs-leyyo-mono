// The photo desk of the shop: a customer uploads a photo of a bike with a caption; the routes
// differ in where the file is kept while the request runs. `@leyyo/file-probe` is imported for the
// server alone: with it the content of every file of an `@Upload({ types })` field is checked too.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './photos/photos.controller.ts';
import './probe/probe.controller.ts';
import '@leyyo/file-probe';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
