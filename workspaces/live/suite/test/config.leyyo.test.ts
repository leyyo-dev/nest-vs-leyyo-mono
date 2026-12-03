// Part C on Leyyo: the hub's config area changes values of a section on every process.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until } from '@leyyo/nest-vs-leyyo-shared/testing';
import { TextServer } from './text-server.ts';
import { HookServer, type HookReport } from './hook-server.ts';
import { recordsOf } from './log-lines.ts';
import { PODS, startLeyyoPods, TEST_TIMEOUT_MS, type Pod, type PodPair } from './pods.ts';

const CHANNEL = 'config.values-changed';
const SECTION = 'velo.shop.limits';
/** The time a listener of a change gets in these tests; 30 s by default in Leyyo. */
const HANDLER_TIMEOUT_MS = 400;

/** What one process told the central application about one section of a change. */
interface SectionResult {
  readonly kind: string;
  readonly section: string;
  readonly outcome: string;
  readonly error?: string;
  readonly message?: string;
}

describe('config changed through the hub: Leyyo', () => {
  let hook: HookServer;
  let text: TextServer;
  let pods: PodPair;

  /** Pushes a change of the limits and waits for the result each process reports for it. */
  const change = async (
    version: number,
    values: Readonly<Record<string, unknown>>,
  ): Promise<Record<Pod, SectionResult[]>> => {
    await hook.push(CHANNEL, {
      version,
      actor: 'ops',
      reason: 'the sale',
      config: { [SECTION]: values },
    });
    const ofVersion = (): HookReport[] =>
      hook.reportsOf('config.results').filter((r) => r.data['version'] === version);
    const reports = await until(
      () => Promise.resolve(ofVersion()),
      (found) => found.length >= PODS.length,
      10_000,
    );
    assert.deepEqual(reports.map((r) => r.pod).sort(), [...PODS]);
    const resultsOf = (pod: Pod): SectionResult[] =>
      reports.find((r) => r.pod === pod)?.data['results'] as SectionResult[];
    return { 'pod-a': resultsOf('pod-a'), 'pod-b': resultsOf('pod-b') };
  };

  /** `GET /limits` of both processes. */
  const limits = async (): Promise<Record<Pod, Record<string, unknown>>> => {
    const replies = await pods.get('/limits');
    return {
      'pod-a': replies['pod-a'].body as Record<string, unknown>,
      'pod-b': replies['pod-b'].body as Record<string, unknown>,
    };
  };

  beforeAll(async () => {
    hook = await HookServer.start();
    text = await TextServer.start();
    hook.setState('config.values', { version: 0, config: {} });
    pods = await startLeyyoPods(hook, text, {
      CONFIG_CHANGES_HANDLER_TIMEOUT_MS: String(HANDLER_TIMEOUT_MS),
    });
    await hook.polled(PODS, CHANNEL);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await pods.stop();
    await text.stop();
    await hook.stop();
  });

  test(
    '[nvl-t296] Leyyo: a hub command raises a limit; `@OnConfigChange` runs with the new and the old value on both processes, each reports `applied`, and the change is audited',
    async () => {
      const before = await limits();
      const results = await change(1, { maxItems: 20 });
      const after = await limits();
      for (const pod of PODS) {
        assert.deepEqual(
          before[pod],
          { maxItems: 10, maxWeightKg: 30, maxParcels: 3, region: 'eu', heard: [] },
          pod,
        );
        assert.deepEqual(results[pod], [{ kind: 'config', section: SECTION, outcome: 'applied' }]);
        assert.deepEqual(
          after[pod],
          {
            maxItems: 20,
            maxWeightKg: 30,
            maxParcels: 3,
            region: 'eu',
            heard: ['maxItems 10 -> 20'],
          },
          pod,
        );
        // Written before it applies: the keys, never the values.
        assert.deepEqual(
          recordsOf(pods.of(pod), 'leyyo.audit.hub').at(-1)?.fields,
          { version: 1, actor: 'ops', reason: 'the sale', config: { [SECTION]: ['maxItems'] } },
          pod,
        );
        assert.deepEqual(
          recordsOf(pods.of(pod), 'leyyo.config.ChangeApplier').at(-1)?.fields,
          {
            kind: 'config',
            section: SECTION,
            actor: 'ops',
            reason: 'the sale',
            changes: { maxItems: { previous: 10, next: 20 } },
          },
          pod,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t297] Leyyo: a value that breaks the rule of its key is refused on both processes; the old value stays and no listener runs',
    async () => {
      const results = await change(2, { maxItems: 500 });
      const after = await limits();
      for (const pod of PODS) {
        assert.deepEqual(
          results[pod],
          [
            {
              kind: 'config',
              section: SECTION,
              outcome: 'refused',
              error: 'ConfigChangeRefusedError',
              message: 'Change of velo.shop.limits was refused: invalid value',
            },
          ],
          pod,
        );
        assert.equal(after[pod]['maxItems'], 20, pod);
        assert.deepEqual(after[pod]['heard'], ['maxItems 10 -> 20'], pod);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t298] Leyyo: a listener that throws rolls the value back on both processes, and each reports `rolled-back`',
    async () => {
      const results = await change(3, { maxWeightKg: 50 });
      const after = await limits();
      for (const pod of PODS) {
        assert.deepEqual(
          results[pod],
          [
            {
              kind: 'config',
              section: SECTION,
              outcome: 'rolled-back',
              error: 'ConfigChangeRolledBackError',
              message: 'Change of velo.shop.limits was rolled back: a listener failed',
            },
          ],
          pod,
        );
        assert.equal(after[pod]['maxWeightKg'], 30, pod);
        assert.deepEqual(after[pod]['heard'], ['maxItems 10 -> 20', 'maxWeightKg 30 -> 50'], pod);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t299] Leyyo: a listener that does not end in its time rolls the value back too, and the next change of the section goes on',
    async () => {
      const results = await change(4, { maxParcels: 5 });
      const after = await limits();
      for (const pod of PODS) {
        // The report says the same as for a throw; only the log of the process names the timeout.
        assert.deepEqual(
          results[pod],
          [
            {
              kind: 'config',
              section: SECTION,
              outcome: 'rolled-back',
              error: 'ConfigChangeRolledBackError',
              message: 'Change of velo.shop.limits was rolled back: a listener failed',
            },
          ],
          pod,
        );
        assert.equal(after[pod]['maxParcels'], 3, pod);
        assert.deepEqual(
          recordsOf(pods.of(pod), 'leyyo.config.ChangeApplier')
            .filter((r) => r.message === 'change listener timed out')
            .map((r) => r.fields),
          [{ kind: 'config', section: SECTION, actor: 'ops', timeoutMs: HANDLER_TIMEOUT_MS }],
          pod,
        );
      }
      const next = await change(5, { maxItems: 30 });
      const later = await limits();
      for (const pod of PODS) {
        assert.equal(next[pod][0]?.outcome, 'applied', pod);
        assert.equal(later[pod]['maxItems'], 30, pod);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t300] Leyyo: a `@Sealed` key is declared as sealed to the central application; a command that names it is dropped, the value stays and each process reports `unchanged`',
    async () => {
      const declared = hook.reportsOf('config.declared');
      assert.deepEqual([...new Set(declared.map((r) => r.pod))].sort(), [...PODS]);
      for (const report of declared) {
        const sections = report.data['config'] as {
          name: string;
          fields: { field: string; isSealed: boolean; isOpen: boolean }[];
        }[];
        assert.deepEqual(
          sections
            .find((section) => section.name === SECTION)
            ?.fields.map(
              (f) => `${f.field} ${f.isSealed ? 'sealed' : f.isOpen ? 'open' : 'closed'}`,
            ),
          ['maxItems open', 'maxWeightKg open', 'maxParcels open', 'region sealed'],
          report.pod,
        );
      }
      const results = await change(6, { region: 'us' });
      const after = await limits();
      for (const pod of PODS) {
        assert.deepEqual(
          results[pod],
          [{ kind: 'config', section: SECTION, outcome: 'unchanged' }],
          pod,
        );
        assert.equal(after[pod]['region'], 'eu', pod);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
