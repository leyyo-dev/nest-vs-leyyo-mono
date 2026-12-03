// Mistake 1, side by side: a controller takes a service nobody registered.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { loggedErrorOf, runOf, TEST_TIMEOUT_MS } from './runs.ts';

describe('a provider that is not registered', () => {
  // NestJS: the service is in no `providers`, or in a module the controller's module does not
  // import. Leyyo has no modules: the class has no `@Injectable()`.
  test(
    '[nvl-t106] mistake 1: both fail the start and name the class, the dependency, why and how to fix it; NestJS adds the module, Leyyo a key',
    async () => {
      const [unlisted, unimported, leyyo] = await Promise.all([
        runOf('nest', 'provider.main'),
        runOf('nest', 'provider-import.main'),
        runOf('leyyo', 'provider.main'),
      ]);
      assert.equal(unlisted.code, 1);
      assert.match(
        unlisted.output,
        /ERROR \[ExceptionHandler\] UnknownDependenciesException \[Error\]: Nest can't resolve dependencies of the BikesController \(\?\)\. Please make sure that the argument StockService at index \[0\] is available in the AppModule module\./,
      );
      assert.match(unlisted.output, /Potential solutions:/);
      assert.match(
        unlisted.output,
        /- If StockService is a provider, is it part of the current AppModule\?/,
      );
      assert.match(unlisted.output, /https:\/\/docs\.nestjs\.com\/faq\/common-errors/);
      // No file of the application is named, only classes.
      assert.doesNotMatch(unlisted.output, /bikes\.controller|app\.module/);

      assert.equal(unimported.code, 1);
      assert.match(
        unimported.output,
        /the argument StockService at index \[0\] is available in the BikesModule module\./,
      );
      assert.match(
        unimported.output,
        /- If StockService is exported from a separate @Module, is that module imported within BikesModule\?/,
      );

      assert.equal(leyyo.code, 1);
      const error = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(error?.name, 'leyyo.core.DeveloperError');
      assert.equal(error.code, 'leyyo.core.di.no-provider');
      assert.equal(
        error.message,
        'No provider for StockService, required by the @Inject accessor BikesController._stock',
      );
      assert.equal(error.address, 'https://leyyo.dev/e-leyyo.core.di.no-provider/');
      assert.match(String(error.params['hint']), /the start checks that every accessor/);
      assert.match(
        String(error.params['fix']),
        /^Mark the class @Injectable\(\), or provide the key/,
      );
      // No file of the application either: no `where`, and no frame of the controller or the service.
      assert.equal(error.where, undefined);
      assert.doesNotMatch(leyyo.output, /bikes\.controller|stock\.service/);
    },
    TEST_TIMEOUT_MS,
  );
});
