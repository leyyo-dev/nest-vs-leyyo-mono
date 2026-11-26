'use strict';
/*
 * Preloaded into an application by `lazy.cjs` and the suite of the topic:
 *
 *   node --require ./measure.cjs --expose-gc dist/main.js
 *
 * It records every module the process loads, through the synchronous module hooks of Node.js
 * (`module.registerHooks`), which see ES modules (`import`, `import()`) and CommonJS (`require`)
 * alike, so NestJS, Leyyo and the CommonJS packages under them are counted by one method. On the
 * IPC message `measure` it answers the URLs loaded so far and the heap after a full collection.
 */
const { registerHooks } = require('node:module');

const loaded = new Set();

registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    loaded.add(result.url);
    return result;
  },
});

process.on('message', (message) => {
  if (message !== 'measure') return;
  if (typeof globalThis.gc === 'function') globalThis.gc();
  const memory = process.memoryUsage();
  process.send({ urls: [...loaded], heapUsed: memory.heapUsed, rss: memory.rss });
});
