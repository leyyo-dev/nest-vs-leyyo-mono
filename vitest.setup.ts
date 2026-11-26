// Test workers write nothing to stdout. The default log writer of leyyo/core writes there, and
// Vitest captures only console output, not stdout; its own reports come from the main process,
// so they are not affected. Tests of a writer give it a stream of their own.
process.stdout.write = () => true;
