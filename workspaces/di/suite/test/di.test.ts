// Dependency injection, side by side: the start of each application where a controller asks for
// a mailer it cannot get, run from its build as `npm start` runs it.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';

const TEST_TIMEOUT_MS = 30_000;

describe('start', () => {
  // A1. The Stack Overflow question "Nest can't resolve dependencies of the X (?)" (~172k views): a provider
  // asked for by an interface, or by a class imported with `import type`, leaves only `Object`
  // or `Function` in the decorator metadata. Nest 12 fails at the start (as Leyyo does) and names
  // the index, not the dependency; its `import type` hint shows on the interface case only.
  // Leyyo's @Inject takes a value, so an interface or a type-only import does not compile; a key
  // nobody provides fails the start with its name and the accessor.
  test(
    '[samples-t13] A1 a mailer asked for by an interface or a type-only import: both fail at the start, Leyyo names the key',
    async () => {
      const [byInterface, byTypeOnly, fromLeyyo] = await Promise.all([
        apps.exit('nest', 'interface.main'),
        apps.exit('nest', 'import-type.main'),
        apps.exit('leyyo', 'main'),
      ]);
      assert.equal(byInterface.code, 1);
      assert.match(
        byInterface.output,
        /can't resolve dependencies of the InterfaceReceiptsController \(\?\)\. Please make sure that the argument at index \[0\]/,
      );
      assert.match(byInterface.output, /using 'import type' instead of 'import'/);
      assert.equal(byTypeOnly.code, 1);
      assert.match(
        byTypeOnly.output,
        /can't resolve dependencies of the TypeOnlyReceiptsController \(\?\)\. Please make sure that the argument Function at index \[0\]/,
      );
      assert.doesNotMatch(byTypeOnly.output, /import type/);
      assert.equal(fromLeyyo.code, 1);
      assert.match(fromLeyyo.output, /leyyo\.core\.di\.no-provider/);
      assert.match(
        fromLeyyo.output,
        /No provider for Token\(velo\.shop\.Mailer\), required by the @Inject accessor ReceiptsController\._mailer/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});
