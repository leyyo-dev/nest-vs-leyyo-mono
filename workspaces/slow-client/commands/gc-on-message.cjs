'use strict';
// Preloaded into every application of the command (`--expose-gc --require`), on both sides alike:
// the message `gc` on the IPC channel runs two full collections and answers `gc-done`, so the
// command can read what a process keeps without the timing of V8's own collector. A signal is not
// used: NestJS's shutdown hooks stop the application on SIGUSR2. Nothing else changes; the channel
// is unreferenced, so it never keeps a process alive.
if (process.channel !== undefined) {
  process.channel.unref();
  process.on('message', (message) => {
    if (message !== 'gc') return;
    global.gc();
    global.gc();
    process.send('gc-done');
  });
}
