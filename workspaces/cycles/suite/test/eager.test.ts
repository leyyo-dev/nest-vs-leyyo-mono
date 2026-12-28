// Case 5, side by side: a cycle the container itself must find, because nothing stops the
// import: `inject()` at construction on Leyyo, constructor injection by token on NestJS.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';
import { SingleApp } from './single-app.ts';

/** The cycle as the first resolution finds it: the chain starts at the class the call asked for. */
const LEYYO_CYCLE =
  /"code":"leyyo\.core\.di\.cycle","where":"src\/eager\/(naive|at-start)\/payments\.service\.ts:8".*"message":"Dependency cycle: OrdersService → PaymentsService → OrdersService; break it with a lazy @Inject accessor"/;

/** The fix of the first resolution: the accessor goes into the orders. */
const LEYYO_FIX_IN_ORDERS =
  'In one of the classes (OrdersService), take the other as a lazy accessor instead of a constructor-time value:\\n@Inject(PaymentsService) accessor other!: PaymentsService;\\n(@Inject(lazyRef(() => PaymentsService)) on both sides when their files import each other), or move what both use into a third class.';

const NEST_CYCLE =
  /CircularDependencyException \[Error\]: A circular dependency has been detected inside "OrdersService"\. Please, make sure that each side of a bidirectional relationships are decorated with "forwardRef\(\)"\./;

/** What `leyyo extract` prints when it wrote the records and has nothing to say about the code. */
const GEN_WRITTEN =
  /^\S+ +INFO +leyyo\.cli\.Cli +written +workspace=\. file=src\/assets\/leyyo\/types\.json\n$/;

/**
 * What `leyyo extract` prints for a class name that two classes without an FQN share in a package
 * (`@leyyo/cli-manifest` 2.0.82), here the `fixed` and the `naive` variant in one application.
 */
const genShared = (name: string): string =>
  `WARN   leyyo.cli.Cli  2 classes without an FQN are named ${name} (src/eager/fixed/${file(name)}:6, src/eager/naive/${file(name)}:6); their inject() reads are not recorded, so the start cannot check them for a cycle: give each an @Fqn  workspace=. file=src/eager/fixed/${file(name)}:6 member=${name}\n`;

const file = (name: string): string => `${name.replace('Service', '').toLowerCase()}.service.ts`;

/**
 * `leyyo extract`, then the build, both of which must end well; the records of the build. `leyyo extract`
 * prints nothing when the records it would write are the ones on disk.
 */
const generated = async (
  app: SingleApp,
  isWritten = true,
): Promise<Readonly<Record<string, unknown>>> => {
  const gen = await app.gen();
  assert.equal(gen.code, 0, gen.output);
  if (isWritten) {
    assert.match(gen.output, GEN_WRITTEN);
  } else {
    assert.equal(gen.output, '');
  }
  const build = await app.build();
  assert.equal(build.code, 0, build.output);
  return app.records();
};

/**
 * A build without `leyyo extract`, as a developer who took it out of the `build` script: the
 * application has no records.
 */
const built = async (app: SingleApp): Promise<void> => {
  app.edit(
    'package.json',
    '"build": "leyyo build',
    '"build": "rimraf dist && tsc -p tsconfig.build.json',
  );
  const build = await app.build();
  assert.equal(build.code, 0, build.output);
  assert.equal(app.text('src/assets/leyyo/types.json'), undefined);
  assert.equal(app.text('dist/assets/leyyo/types.json'), undefined);
};

/**
 * Runs the processes of `run` as a deployment starts them: without the `NODE_ENV=test` of the
 * test runner, which the core takes for a test process that needs no records.
 */
const asDeployed = async <T>(run: () => Promise<T>): Promise<T> => {
  const saved = process.env['NODE_ENV'];
  delete process.env['NODE_ENV'];
  try {
    return await run();
  } finally {
    if (saved !== undefined) {
      process.env['NODE_ENV'] = saved;
    }
  }
};

describe('a cycle through eager resolution', () => {
  // With classes in the constructors NestJS never sees this cycle on ES modules: it is case 1
  // (nvl-t89). By token it does, at the start. Leyyo creates a service on first use; its start
  // reads what `leyyo extract` recorded, and on these versions that holds a class that is
  // `@Injectable()` alone, as `leyyo generate service` writes one, by its class name, unless
  // another class without an FQN in the package has that name (`@leyyo/cli-manifest` 2.0.82).
  test(
    '[nvl-t100] case 5 as first written: both fail the start. NestJS names one class and forwardRef; Leyyo, @Injectable() alone with the records of leyyo extract in its build, names the chain, the line of the inject() and a fix in class names, before the server listens',
    async () => {
      const single = new SingleApp('eager-naive', 'naive');
      try {
        const records = await generated(single);
        assert.deepEqual(records['injects'], {
          '#OrdersService': ['#PaymentsService'],
          '#PaymentsService': ['#OrdersService'],
        });
        assert.deepEqual(records['injectSites'], {
          '#OrdersService': { '#PaymentsService': 'src/eager/naive/orders.service.ts:8' },
          '#PaymentsService': { '#OrdersService': 'src/eager/naive/payments.service.ts:8' },
        });
        const [nest, leyyo] = await Promise.all([
          apps.exit('nest', 'eager.naive.main'),
          single.apps.exit('leyyo', single.entry),
        ]);
        assert.equal(nest.code, 1);
        assert.match(nest.output, NEST_CYCLE);
        assert.doesNotMatch(nest.output, /PaymentsService/);
        assert.equal(leyyo.code, 1);
        assert.match(
          leyyo.output,
          /"message":"application start failed".*"code":"leyyo\.core\.di\.cycle","where":"src\/eager\/naive\/orders\.service\.ts:8".*"message":"Dependency cycle: OrdersService → PaymentsService → OrdersService; break it with a lazy @Inject accessor","params":\{"chain":\["OrdersService","PaymentsService","OrdersService"\],"where":"src\/eager\/naive\/orders\.service\.ts:8"/,
        );
        // Since `@leyyo/core` 2.0.202 the start check begins the chain at the class the controller
        // takes (OrdersController's @Inject accessor), as the first call does without records
        // (nvl-t101): the chain, its line and its fix are the same in both.
        assert.ok(leyyo.output.includes(`"fix":"${LEYYO_FIX_IN_ORDERS}"`));
        assert.doesNotMatch(
          leyyo.output,
          /"message":"(application started|http server listening)"/,
        );
        assert.equal(leyyo.output.match(/"code":"leyyo\.core\.di\.cycle"/g)?.length, 1);
      } finally {
        single.remove();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t101] case 5 around the start check of Leyyo: a build without the records of leyyo extract fails the start in production with leyyo.core.di.records.missing; with DI_RECORDS_MISSING_REASON, and on a developer machine with the warning of the same key, it starts and every request is a 500 with the chain in the log; marked eager it fails the start without records; with @Fqn on both services the chain is in FQNs and the fix still in class names; in one package with a second OrdersService and PaymentsService (the fixed variant) leyyo extract warns about each shared name and records no inject() of them, so the variant without a cycle starts and answers (it failed its start with a cycle it does not have before @leyyo/cli-manifest 2.0.82) and the one with the cycle starts too and answers 500',
    async () => {
      const bare = new SingleApp('eager-bare', 'naive');
      const named = new SingleApp('eager-named', 'named');
      const shared = new SingleApp('eager-shared', 'naive', 'fixed');
      try {
        const [, namedRecords, sharedGen] = await Promise.all([
          built(bare),
          generated(named),
          shared.gen(),
        ]);

        // No records, not a developer machine: since `@leyyo/core` 2.0.295 (nvl-1014) the start
        // fails before the server listens, whatever the code holds.
        const refused = await asDeployed(() => bare.apps.exit('leyyo', bare.entry));
        assert.equal(refused.code, 1);
        assert.match(
          refused.output,
          /"message":"application start failed".*"code":"leyyo\.core\.di\.records\.missing".*"message":"The application has no types\.json of leyyo extract and runs in production"/,
        );
        assert.ok(
          refused.output.includes(
            `"fix":"DI_RECORDS_MISSING_REASON='no inject() cycles, every DTO declares its fields' lets it start without the file. Else build with leyyo extract (npm run build runs it) and ship dist/assets/leyyo/types.json with the application."`,
          ),
        );
        assert.doesNotMatch(refused.output, /di\.cycle|"message":"application started"/);

        // The documented way out, a reason given: one warning with it at the start, and the first
        // request finds the cycle, as every start without records did before 2.0.295.
        const [plain, replies] = await asDeployed(async () => {
          const started = await bare.apps.start('leyyo', bare.entry, {
            DI_RECORDS_MISSING_REASON: 'no inject() cycles',
          });
          const answers = [
            await started.send({ method: 'GET', path: '/orders/order-000001/receipt' }),
            await started.send({ method: 'GET', path: '/orders/order-000002/receipt' }),
          ];
          await started.stop();
          return [started, answers] as const;
        });
        assert.match(plain.output, /"message":"application started"/);
        assert.equal(
          plain.output.match(
            /"level":"warn","logger":"leyyo\.core\.InjectRecords","message":"the application runs without types\.json of leyyo extract","fields":\{"file":"assets\/leyyo\/types\.json","lookedIn":"[^"]*\/\.run-eager-bare\/leyyo\/dist\/assets","environment":"production","reason":"no inject\(\) cycles"\}/g,
          )?.length,
          1,
        );
        assert.doesNotMatch(plain.output, /records\.missing/);
        assert.deepEqual(
          replies.map((r) => r.status),
          [500, 500],
        );
        assert.equal((replies[0]?.body as { name: string }).name, 'leyyo.core.InternalError');
        assert.doesNotMatch(JSON.stringify(replies), /Dependency cycle|di\.cycle|PaymentsService/);
        // One error line per request: the cycle is found again each time.
        assert.equal(plain.output.match(/"message":"handler failed"/g)?.length, 2);
        assert.match(plain.output, LEYYO_CYCLE);
        assert.ok(plain.output.includes(`"fix":"${LEYYO_FIX_IN_ORDERS}"`));

        // The same build on a developer machine: a warning at the start, and it still starts.
        const local = await bare.apps.start('leyyo', bare.entry, { IS_LOCAL: 'true' });
        const first = await local.send({ method: 'GET', path: '/orders/order-000001/receipt' });
        await local.stop();
        assert.ok(
          local.output.includes(
            'DeveloperWarning [leyyo.core.di.records.missing, developer]: The application has no types.json of leyyo extract, so the start cannot find a cycle of inject() reads; the first call that creates its classes fails instead',
          ),
        );
        assert.ok(
          local.output.includes(
            'fix:   Run leyyo extract in the application (npm run dev and npm run build run it) and keep src/assets/leyyo/types.json; the build copies it to dist/assets/leyyo.',
          ),
        );
        assert.match(local.output, /application started/);
        assert.equal(first.status, 500);
        assert.match(bare.text('.TODO.md') ?? '', /- Key: `leyyo\.core\.di\.records\.missing`/);

        // The orders marked `eager`, no records: created at the start, where the cycle is found.
        const atStart = await apps.exit('leyyo', 'eager.at-start.main');
        assert.equal(atStart.code, 1);
        assert.match(atStart.output, /"message":"application start failed"/);
        assert.match(atStart.output, LEYYO_CYCLE);
        assert.ok(atStart.output.includes(`"fix":"${LEYYO_FIX_IN_ORDERS}"`));
        assert.doesNotMatch(atStart.output, /"message":"application started"/);

        // The services of `eager.naive` with `@Fqn(FQN)` on both and nothing else changed.
        assert.deepEqual(namedRecords['injects'], {
          'velo.shop.OrdersService': ['velo.shop.PaymentsService'],
          'velo.shop.PaymentsService': ['velo.shop.OrdersService'],
        });
        const exit = await named.apps.exit('leyyo', named.entry);
        assert.equal(exit.code, 1);
        assert.match(
          exit.output,
          /"message":"application start failed".*"code":"leyyo\.core\.di\.cycle","where":"src\/eager\/named\/orders\.service\.ts:10".*"message":"Dependency cycle: velo\.shop\.OrdersService → velo\.shop\.PaymentsService → velo\.shop\.OrdersService; break it with a lazy @Inject accessor"/,
        );
        assert.doesNotMatch(exit.output, /"message":"(application started|http server listening)"/);
        assert.equal(exit.output.match(/"code":"leyyo\.core\.di\.cycle"/g)?.length, 1);
        // The line of code in the fix names the classes, as the code needs them.
        assert.ok(exit.output.includes(`"fix":"${LEYYO_FIX_IN_ORDERS}"`));

        // Two variants in one package: each class name is shared by two classes without an FQN.
        // `leyyo extract` says so and records neither, so the records hold no inject() at all.
        assert.equal(sharedGen.code, 0, sharedGen.output);
        const genLines = sharedGen.output.split(/(?<=\n)/).map((l) => l.replace(/^\S+ +/, ''));
        // What it wrote to the standard output, then its warnings, of the standard error.
        assert.deepEqual(genLines, [
          'INFO   leyyo.cli.Cli  written  workspace=. file=src/assets/leyyo/types.json\n',
          genShared('OrdersService'),
          genShared('PaymentsService'),
        ]);
        const sharedBuild = await shared.build();
        assert.equal(sharedBuild.code, 0, sharedBuild.output);
        assert.deepEqual(
          Object.keys(shared.records()).filter((k) => k.startsWith('inject')),
          [],
        );
        // The variant without a cycle is not refused for the cycle of the other.
        const fixed = await shared.apps.start('leyyo', 'eager.fixed.main');
        const fixedReplies = [
          await fixed.send({ method: 'GET', path: '/orders/order-000001/receipt' }),
          await fixed.send({ method: 'GET', path: '/orders/order-000002/receipt' }),
        ];
        await fixed.stop();
        assert.deepEqual(fixedReplies, RECEIPTS);
        assert.doesNotMatch(fixed.output, /di\.cycle|"level":"(warn|error)"/);
        // The cost: the variant with the cycle is not checked at the start either, records or
        // not; the first request finds it, as with no records.
        const unchecked = await shared.apps.start('leyyo', shared.entry);
        const late = await unchecked.send({ method: 'GET', path: '/orders/order-000001/receipt' });
        await unchecked.stop();
        assert.match(unchecked.output, /"message":"application started"/);
        assert.equal(late.status, 500);
        assert.match(unchecked.output, LEYYO_CYCLE);
        assert.equal(unchecked.output.match(/"code":"leyyo\.core\.di\.cycle"/g)?.length, 1);
        // Only `leyyo extract` warned: the start says nothing, on a developer machine either, where
        // an application without any records is warned.
        const quiet = await shared.apps.start('leyyo', shared.entry, { IS_LOCAL: 'true' });
        // The line may follow the port by a few milliseconds; stopping at once could cut it.
        assert.match(await quiet.outputMatching(/application started/), /application started/);
        await quiet.stop();
        assert.doesNotMatch(quiet.output, /DeveloperWarning|records\.missing|without an FQN/);
      } finally {
        bare.remove();
        named.remove();
        shared.remove();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t102] case 5 fixed: the accessor of the Leyyo error in the orders, as the first request names it, answers; in the payments, as the start named it up to core 2.0.201, the line of the fix stops the import with a ReferenceError of Node.js and its lazyRef form answers; forwardRef around both tokens on NestJS answers',
    async () => {
      const single = new SingleApp('eager-fixed', 'naive');
      const service = 'src/eager/naive/payments.service.ts';
      try {
        // The line of code of the start error, typed into the class it names. The orders import
        // the payments, so the payments are defined first and the decorator reads a class that
        // is not there yet: case 1.
        single.edit(service, 'import { inject, Injectable }', 'import { Inject, Injectable }');
        single.edit(
          service,
          '  private readonly _orders = inject(OrdersService);',
          '  @Inject(OrdersService)\n  private accessor _orders!: OrdersService;',
        );
        assert.deepEqual((await generated(single))['injects'], {
          '#OrdersService': ['#PaymentsService'],
        });
        const asWritten = await single.apps.exit('leyyo', single.entry);
        assert.equal(asWritten.code, 1);
        assert.match(
          asWritten.output,
          /payments\.service\.js:\d+\n.*Inject\(OrdersService\).*\n.*\n\nReferenceError: Cannot access 'OrdersService' before initialization/,
        );
        assert.doesNotMatch(asWritten.output, /leyyo\.core\.|"message":/);
        // The form the same fix gives in brackets, on this side only.
        single.edit(
          service,
          'import { Inject, Injectable }',
          'import { Inject, Injectable, lazyRef }',
        );
        single.edit(service, '@Inject(OrdersService)', '@Inject(lazyRef(() => OrdersService))');
        // An accessor is not an `inject()` read: the records stay as they are.
        await generated(single, false);
        const app = await single.apps.start('leyyo', single.entry);
        const inPayments = [
          await app.send({ method: 'GET', path: '/orders/order-000001/receipt' }),
          await app.send({ method: 'GET', path: '/orders/order-000002/receipt' }),
        ];
        await app.stop();
        assert.deepEqual(inPayments, RECEIPTS);
        const [leyyo, nest] = await Promise.all([
          receiptsOf('leyyo', 'eager.fixed.main'),
          receiptsOf('nest', 'eager.fixed.main'),
        ]);
        assert.deepEqual(leyyo.replies, RECEIPTS);
        assert.deepEqual(nest.replies, RECEIPTS);
      } finally {
        single.remove();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
