'use strict';
// Packs the SDK nestia generated into this package: the build of `sdk/{version}` of the inventory
// service and the types its functions name, without the controllers and modules of the server.
const fs = require('node:fs');

const from = '../inventory/dist/nestia';
const to = 'dist/nestia';

fs.rmSync(to, { recursive: true, force: true });
for (const folder of ['sdk', 'server']) {
  fs.cpSync(`${from}/${folder}`, `${to}/${folder}`, {
    recursive: true,
    filter: (source) => !/\.(controller|module)\./.test(source),
  });
}
// CommonJS, the module kind the generated SDK is written for.
fs.copyFileSync(`${from}/package.json`, `${to}/package.json`);
