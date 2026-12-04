// Case 5, side by side: a cycle the container itself must find, because nothing stops the
// import: `inject()` at construction on Leyyo, constructor injection by token on NestJS.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { apps } from './apps.ts';
import { RECEIPTS, receiptsOf, TEST_TIMEOUT_MS } from './receipts.ts';

const LEYYO_CYCLE =
  /"code":"leyyo\.core\.di\.cycle".*"message":"Dependency cycle: OrdersService → PaymentsService → OrdersService; break it with a lazy @Inject accessor"/;

/** The same cycle read at the start from the records of `leyyo gen`: the names are FQNs. */
const LEYYO_CYCLE_AT_START =
  /"message":"application start failed".*"code":"leyyo\.core\.di\.cycle".*"message":"Dependency cycle: velo\.shop\.PaymentsService → velo\.shop\.OrdersService → velo\.shop\.PaymentsService; break it with a lazy @Inject accessor"/;

/** `injects` of the type records `leyyo gen` wrote, as the build copied them next to the code. */
const recordedInjects = (): unknown =>
  (
    JSON.parse(
      readFileSync(new URL('../../leyyo/dist/assets/leyyo/types.json', import.meta.url), 'utf8'),
    ) as { injects?: unknown }
  ).injects;

describe('a cycle through eager resolution', () => {
  // With classes in the constructors NestJS never sees this cycle on ES modules: it is case 1
  // (nvl-t89). By token it does, at the start. Leyyo creates a service on first use; the start
  // check of `@leyyo/core` 2.0.167 reads what `leyyo gen` recorded, and it records only classes
  // with an FQN. The services as first written are `@Injectable()` alone, as `leyyo generate
  // service` writes one, so its start still succeeds and the first request finds the cycle.
  test(
    '[nvl-t100] case 5 as first written: NestJS fails the start and names forwardRef; Leyyo still starts with the records of leyyo gen in its build (they hold no class without @Fqn), and the first request is a 500 with the chain in the log',
    async () => {
      // The whole record of the package: the two services of the `named` variant, no other.
      assert.deepEqual(recordedInjects(), {
        'velo.shop.OrdersService': ['velo.shop.PaymentsService'],
        'velo.shop.PaymentsService': ['velo.shop.OrdersService'],
      });
      const [nest, leyyo] = await Promise.all([
        apps.exit('nest', 'eager.naive.main'),
        receiptsOf('leyyo', 'eager.naive.main'),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /CircularDependencyException \[Error\]: A circular dependency has been detected inside "OrdersService"\. Please, make sure that each side of a bidirectional relationships are decorated with "forwardRef\(\)"\./,
      );
      assert.doesNotMatch(nest.output, /PaymentsService/);
      assert.match(leyyo.output, /"message":"application started"/);
      assert.deepEqual(
        leyyo.replies.map((r) => r.status),
        [500, 500],
      );
      assert.equal((leyyo.replies[0]?.body as { name: string }).name, 'leyyo.core.InternalError');
      assert.doesNotMatch(
        JSON.stringify(leyyo.replies),
        /Dependency cycle|di\.cycle|PaymentsService/,
      );
      // One error line per request: the cycle is found again each time.
      assert.equal(leyyo.output.match(/"message":"handler failed"/g)?.length, 2);
      assert.match(leyyo.output, LEYYO_CYCLE);
      assert.match(
        leyyo.output,
        /In one of the classes \(OrdersService\), take the other as a lazy accessor/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t101] case 5 failing the start on Leyyo: with the service marked eager, the same chain; with @Fqn on both services and the records of leyyo gen, before the server listens, the chain and the code of its fix written with FQNs',
    async () => {
      const leyyo = await apps.exit('leyyo', 'eager.at-start.main');
      assert.equal(leyyo.code, 1);
      assert.match(leyyo.output, /"message":"application start failed"/);
      assert.match(leyyo.output, LEYYO_CYCLE);
      assert.doesNotMatch(leyyo.output, /"message":"application started"/);
      // The services of `eager.naive` with `@Fqn(FQN)` on both and nothing else changed.
      const named = await apps.exit('leyyo', 'eager.named.main');
      assert.equal(named.code, 1);
      assert.match(named.output, LEYYO_CYCLE_AT_START);
      assert.doesNotMatch(named.output, /"message":"(application started|http server listening)"/);
      assert.equal(named.output.match(/"code":"leyyo\.core\.di\.cycle"/g)?.length, 1);
      // The line of code in the fix names FQNs where the code needs the classes; the error of
      // the first request (nvl-t100) writes `@Inject(PaymentsService) accessor other!: …`.
      assert.ok(
        named.output.includes(
          'In one of the classes (velo.shop.PaymentsService), take the other as a lazy accessor instead of a constructor-time value:\\n@Inject(velo.shop.OrdersService) accessor other!: velo.shop.OrdersService;',
        ),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t102] case 5 fixed: the accessor the Leyyo error names, forwardRef around both tokens on NestJS; both answer',
    async () => {
      const [leyyo, nest] = await Promise.all([
        receiptsOf('leyyo', 'eager.fixed.main'),
        receiptsOf('nest', 'eager.fixed.main'),
      ]);
      assert.deepEqual(leyyo.replies, RECEIPTS);
      assert.deepEqual(nest.replies, RECEIPTS);
    },
    TEST_TIMEOUT_MS,
  );
});
