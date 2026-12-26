// nvl-48: the unit test of a service with three dependencies, as each side's team writes it. The
// tests of `../leyyo/test` and `../nest/test` are the subject: this file runs each side's own test
// runner as a process and asserts which of their tests pass, which fail and with what.
import { strict as assert } from 'node:assert';
import { beforeAll, describe, test } from 'vitest';
import { apps } from './apps.ts';
import {
  changed,
  countOf,
  failureOf,
  runTests,
  TEST_TIMEOUT_MS,
  typeCheck,
  type SideRun,
  type TypeCheck,
} from './sides.ts';

const UNIT = 'test/order.service.test.ts';
const USE_MOCKER = 'test/variants/use-mocker.test.ts';
const SUITES = 'test/variants/suites.test.ts';
const FOUR = ['velo-t1', 'velo-t2', 'velo-t3', 'velo-t4'];
const LEYYO = apps.folderOf('leyyo');
const NEST = apps.folderOf('nest');

/** The lines of a type check that are about `file`. */
const errorsOf = (check: TypeCheck, file: string): string[] =>
  check.output.split('\n').filter((line) => line.startsWith(file));

describe('a unit test of a service with three dependencies', () => {
  test(
    '[nvl-t462] both unit tests pass; two lines per mocked dependency on both sides, the NestJS mocks list their methods by hand',
    async () => {
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, UNIT), runTests(NEST, UNIT)]);
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, FOUR, []]);
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, FOUR, []]);

      const leyyoCount = countOf('leyyo', UNIT);
      const nestCount = countOf('nest', UNIT);
      assert.deepEqual([leyyoCount.lines, leyyoCount.setup], [60, 19]);
      assert.deepEqual([nestCount.lines, nestCount.setup], [58, 22]);
      // Per dependency: the line that makes the mock and the line that hands it to the container.
      for (const pattern of [/\borders\b/, /\bmail\b/, /\bclock\b/]) {
        assert.equal(leyyoCount.naming(pattern), 2);
        assert.equal(nestCount.naming(pattern), 2);
      }
      // Leyyo's mock is made from the class; the documented NestJS mock names each method it needs.
      assert.equal(leyyoCount.naming(/vi\.fn\(\)/), 0);
      assert.equal(nestCount.naming(/vi\.fn\(\)/), 3);
      // Leyyo's test application is strict and sees only the service (`classes`, `strict`), as
      // NestJS's testing module sees only its providers.
      assert.equal(leyyoCount.naming(/^\s*(classes: \[OrderService\]|strict: true),$/), 2);
      // What makes Vitest run each side's decorators: the config of `@leyyo/test/vitest-config`
      // (Leyyo, since 2.0.46), the SWC plugin of the documentation's recipe (NestJS, two more
      // packages).
      assert.equal(countOf('leyyo', 'vitest.config.ts').lines, 2);
      assert.equal(countOf('nest', 'vitest.config.ts').lines, 7);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t463] `useMocker` and Suites pass the same four tests with typed mocks made from the classes',
    async () => {
      const [mocker, suites] = await Promise.all([
        runTests(NEST, USE_MOCKER),
        runTests(NEST, SUITES),
      ]);
      assert.deepEqual([mocker.code, mocker.passed, mocker.failed], [0, FOUR, []]);
      assert.deepEqual([suites.code, suites.passed, suites.failed], [0, FOUR, []]);
      const mockerCount = countOf('nest', USE_MOCKER);
      const suitesCount = countOf('nest', SUITES);
      assert.deepEqual([mockerCount.lines, mockerCount.setup], [65, 28]);
      assert.deepEqual([suitesCount.lines, suitesCount.setup], [54, 18]);
      for (const pattern of [/\borders\b/, /\bmail\b/, /\bclock\b/]) {
        assert.equal(mockerCount.naming(pattern), 2);
        assert.equal(suitesCount.naming(pattern), 2);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t464] a dependency that is not mocked: NestJS refuses to build the module, Leyyo runs the real one; `useMocker` and `classes` change both',
    async () => {
      const file = 'test/variants/unmocked.test.ts';
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, file), runTests(NEST, file)]);
      // velo-t20: the documented default of each side. NestJS: `compile()` rejects and names the
      // class and its index. Leyyo: the real mail sender delivered, the test passed.
      // velo-t21: the clock left out. NestJS with `useMocker`: `now()` answers undefined, a
      // TypeError in the service. Leyyo with `classes`: `No provider for Clock` at its first use.
      // velo-t34: the mail sender left out. NestJS with `useMocker`: a mock, the test passes.
      // Leyyo with `classes`: the same error, caught by the service's own catch: one log line.
      const ids = ['velo-t20', 'velo-t21', 'velo-t34'];
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [0, ids, []]);
      assert.deepEqual([nest.code, nest.passed, nest.failed], [0, ids, []]);
    },
    TEST_TIMEOUT_MS,
  );

  describe('after `MailSender.send` is renamed to `sendMail`', () => {
    let leyyoCheck: TypeCheck;
    let nestCheck: TypeCheck;
    let leyyo: SideRun;
    let nest: SideRun;
    let mocker: SideRun;
    let suites: SideRun;

    beforeAll(async () => {
      const leyyoCopy = changed('leyyo', 'renamed', 'unit');
      const nestCopy = changed('nest', 'renamed', 'unit');
      [leyyoCheck, nestCheck, leyyo, nest, mocker, suites] = await Promise.all([
        typeCheck(leyyoCopy),
        typeCheck(nestCopy),
        runTests(leyyoCopy, UNIT),
        runTests(nestCopy, UNIT),
        runTests(nestCopy, USE_MOCKER),
        runTests(nestCopy, SUITES),
      ]);
    }, TEST_TIMEOUT_MS);

    test('[nvl-t465] the type check stops the Leyyo test, the `useMocker` test and the Suites test; the documented `useValue` test compiles', () => {
      assert.notEqual(leyyoCheck.code, 0);
      assert.deepEqual(errorsOf(leyyoCheck, UNIT), [
        `${UNIT}(49,27): error TS2339: Property 'send' does not exist on type 'Mocked<MailSender>'.`,
        `${UNIT}(64,10): error TS2339: Property 'send' does not exist on type 'Mocked<MailSender>'.`,
      ]);
      assert.notEqual(nestCheck.code, 0);
      assert.deepEqual(errorsOf(nestCheck, UNIT), []);
      assert.equal(errorsOf(nestCheck, USE_MOCKER).length, 2);
      assert.match(
        errorsOf(nestCheck, USE_MOCKER)[0] ?? '',
        /Property 'send' does not exist on type 'MockedObject<MailSender>'\./,
      );
      assert.equal(errorsOf(nestCheck, SUITES).length, 2);
      assert.match(
        errorsOf(nestCheck, SUITES)[0] ?? '',
        /Property 'send' does not exist on type 'Mocked<MailSender>'\./,
      );
    });

    test('[nvl-t466] run without the type check: the stale `useValue` mock and the Suites mock pass "a mail that fails" although no mail call is made', () => {
      // Leyyo: the mock has `sendMail` now, so `mail.send` is undefined in the test itself.
      assert.deepEqual(leyyo.passed, ['velo-t1', 'velo-t3']);
      assert.deepEqual(leyyo.failed, ['velo-t2', 'velo-t4']);
      assert.equal(
        failureOf(leyyo, 'velo-t2'),
        "TypeError: Cannot read properties of undefined (reading 'mock')",
      );
      assert.equal(
        failureOf(leyyo, 'velo-t4'),
        "TypeError: Cannot read properties of undefined (reading 'mockRejectedValue')",
      );
      assert.deepEqual([mocker.passed, mocker.failed], [leyyo.passed, leyyo.failed]);
      // NestJS as documented: the service calls `sendMail`, which the mock lacks; its own catch
      // takes the TypeError, so only the test that reads the mail call fails. velo-t4 sets
      // `mail.send` to reject, nobody calls it, and it passes.
      assert.deepEqual(nest.passed, ['velo-t1', 'velo-t3', 'velo-t4']);
      assert.deepEqual(nest.failed, ['velo-t2']);
      assert.match(failureOf(nest, 'velo-t2'), /^AssertionError/);
      // Suites: a mock that answers any member name.
      assert.deepEqual([suites.passed, suites.failed], [nest.passed, nest.failed]);
    });
  });

  describe('after a fourth dependency is added to the service', () => {
    let leyyoCheck: TypeCheck;
    let nestCheck: TypeCheck;
    let leyyo: SideRun;
    let leyyoStrict: SideRun;
    let nest: SideRun;
    let mocker: SideRun;
    let suites: SideRun;

    beforeAll(async () => {
      const leyyoCopy = changed('leyyo', 'fourth', 'unit');
      const nestCopy = changed('nest', 'fourth', 'unit');
      [leyyoCheck, nestCheck, leyyo, leyyoStrict, nest, mocker, suites] = await Promise.all([
        typeCheck(leyyoCopy),
        typeCheck(nestCopy),
        runTests(leyyoCopy, UNIT),
        runTests(leyyoCopy, 'test/variants/fourth.test.ts'),
        runTests(nestCopy, UNIT),
        runTests(nestCopy, USE_MOCKER),
        runTests(nestCopy, SUITES),
      ]);
    }, TEST_TIMEOUT_MS);

    test('[nvl-t467] every NestJS test and every strict Leyyo test fails and names the new class; neither side has a compile error', () => {
      assert.deepEqual([leyyoCheck.code, nestCheck.code], [0, 0]);
      assert.deepEqual([nest.passed, nest.failed], [[], FOUR]);
      for (const id of FOUR) {
        assert.equal(
          failureOf(nest, id),
          "Error: Nest can't resolve dependencies of the OrderService (OrderRepository, MailSender, Clock, ?). Please make sure that the argument StockClient at index [3] is available in the RootTestModule module.",
        );
      }
      // Leyyo's strict test application fails its start the same way (since @leyyo/test 2.0.49).
      assert.deepEqual([leyyo.code, leyyo.passed, leyyo.failed], [1, [], FOUR]);
      // The start of the file's application fails in its hook, so the four never run (the report
      // has them skipped) and the hook's error names the class once.
      assert.ok(
        leyyo.output.includes(
          'DeveloperError: No provider for StockClient, required by the @Inject accessor OrderService._stock',
        ),
      );
      // Without `strict` (test/variants/fourth.test.ts): velo-t40: the real stock client reserved the bike in the unit test. velo-t41: with
      // `classes: [OrderService]` the same three mocks end in `No provider for StockClient`.
      assert.deepEqual([leyyoStrict.passed, leyyoStrict.failed], [['velo-t40', 'velo-t41'], []]);
    });

    test('[nvl-t468] the `useMocker` and Suites tests pass unchanged: the new dependency is a mock', () => {
      assert.deepEqual([mocker.code, mocker.passed, mocker.failed], [0, FOUR, []]);
      assert.deepEqual([suites.code, suites.passed, suites.failed], [0, FOUR, []]);
    });
  });

  test(
    '[nvl-t469] between two tests of a file both sides keep the answer a mock was given and forget its calls; Leyyo also keeps the real instances',
    async () => {
      const file = 'test/variants/leak.test.ts';
      const [leyyo, nest] = await Promise.all([runTests(LEYYO, file), runTests(NEST, file)]);
      // velo-t23: no call of the first test is seen. velo-t24: the answer the first test set is.
      assert.deepEqual(nest.passed, ['velo-t22', 'velo-t23']);
      assert.deepEqual(nest.failed, ['velo-t24']);
      // velo-t25: the real mail sender of the file's application still has the first test's mail.
      assert.deepEqual(leyyo.passed, ['velo-t22', 'velo-t23']);
      assert.deepEqual(leyyo.failed, ['velo-t24', 'velo-t25']);
    },
    TEST_TIMEOUT_MS,
  );
});
