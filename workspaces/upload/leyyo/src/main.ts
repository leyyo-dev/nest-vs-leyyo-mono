// The photo desk of the shop: a customer uploads a photo of a bike with a caption; the routes
// differ in where the file is kept while the request runs.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './photos/photos.controller.ts';
import './probe/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
