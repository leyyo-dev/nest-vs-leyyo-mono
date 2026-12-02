'use strict';
/*
 * Preloaded into an application by `lazy.cjs`, `../../lazy-curve/commands/curve.cjs` and the
 * suites of both topics:
 *
 *   node --require ./measure.cjs dist/main.js
 *
 * It records every module the process loads, through the synchronous module hooks of Node.js
 * (`module.registerHooks`), which see ES modules (`import`, `import()`) and CommonJS (`require`)
 * alike, so NestJS, Leyyo and the CommonJS packages under them are counted by one method. The
 * hooks are those of the thread that loads it: a worker thread started with the same options
 * counts its own modules, never the main thread's. On the IPC messages of its parent:
 *
 *   measure  answers the URLs loaded so far, and the heap and the RSS after a full collection
 *   watch    starts sampling the RSS and the heap every 2 ms, without a collection
 *   peak     stops the sampling and answers the highest RSS and heap it saw
 */
const { registerHooks } = require('node:module');
const v8 = require('node:v8');
const vm = require('node:vm');
const { isMainThread } = require('node:worker_threads');

// The full collection before a sample. Taken through V8 instead of `--expose-gc`: a worker started
// with the options of the process (`execArgv: process.execArgv`, as `@Isolated()` of Leyyo does)
// refuses `--expose-gc`, so the flag would break the isolated rows.
v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc');

const loaded = new Set();

registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    loaded.add(result.url);
    return result;
  },
});

let watch;
let peak = { rss: 0, heapUsed: 0 };

function sample() {
  const memory = process.memoryUsage();
  peak = {
    rss: Math.max(peak.rss, memory.rss),
    heapUsed: Math.max(peak.heapUsed, memory.heapUsed),
  };
}

if (isMainThread) {
  process.on('message', (message) => {
    if (message === 'measure') {
      gc();
      const memory = process.memoryUsage();
      process.send({ urls: [...loaded], heapUsed: memory.heapUsed, rss: memory.rss });
    } else if (message === 'watch') {
      peak = { rss: 0, heapUsed: 0 };
      sample();
      watch = setInterval(sample, 2);
      process.send({ watching: true });
    } else if (message === 'peak') {
      clearInterval(watch);
      sample();
      process.send({ peak });
    }
  });
}
