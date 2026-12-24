// nvl-1065, the row of @nestjs/locks, the official package (1.0.1): the scenarios of
// nightly-job.test.ts sent to a NestJS application whose job is `@Cron` with `@OnOneInstance()`
// and `@WithoutOverlapping()`, as the locks chapter of the NestJS documentation writes it, over the
// lock store in PostgreSQL the application writes (`official/nest/src/postgres-lock.store.ts`):
// the package has no store but the one in memory. `ly-postgres`, `SQL_POSTGRES_*`; skipped without it.
import { afterAll, afterEach, beforeAll, beforeEach, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type pg from 'pg';
import { until } from '@leyyo/nest-vs-leyyo-shared/testing';
import { exitOf, Stage } from './stage.ts';

const HOST = process.env['SQL_POSTGRES_HOST'];
const SETUP_TIMEOUT_MS = 30_000;
const TEST_TIMEOUT_MS = 90_000;
/** How far ahead a night is set: the pods must be up before it. */
const AHEAD_MS = 5_000;
/** The lease of `@OnOneInstance()` by default: the module's `ttl`, 30 s. */
const LEASE_MS = 30_000;
/** The line the pod that owns the job writes when it takes the lease. */
const LEASE_LINE =
  /LOG \[Locks\] NightlyReportJob\.run runs on this instance \(lease "velo:nightly-report:owner", fencing token \d+\)/g;

let pool: pg.Pool;
let stage: Stage;

describe.skipIf(HOST === undefined)('a nightly job across pods, NestJS on @nestjs/locks', () => {
  beforeAll(() => {
    pool = Stage.pool();
  }, SETUP_TIMEOUT_MS);

  beforeEach(async () => {
    stage = new Stage(pool);
    await stage.create();
  });

  afterEach(async () => {
    await stage.stop();
  });

  afterAll(async () => {
    await Stage.dropAll(pool);
    await pool.end();
  });

  test(
    '[nvl-t1066] two pods, as documented with a store of its own: one pod owns the job on a lease and runs the night once, with its fencing token; the other writes nothing about it',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const pods = await stage.officialPods('main', 2, stage.env(night.pattern));
      await Stage.until(night.at, 2_000);
      const rows = await stage.rows('nest-locks');
      assert.equal(rows.length, 1, JSON.stringify(rows));
      const [row] = rows;
      assert.ok(row !== undefined);
      assert.equal(row.night.toISOString(), night.at.toISOString());
      assert.ok(row.endedAt !== null);
      assert.ok(Number(row.fence) >= 1, JSON.stringify(rows));
      const owners = pods.filter((p) => (p.output.match(LEASE_LINE) ?? []).length === 1);
      assert.equal(owners.length, 1, pods.map((p) => p.output).join('\n---\n'));
      // The other pod skips the time with a line at the debug level of Nest's default logger.
      const other = pods.find((p) => p !== owners[0]);
      assert.match(
        other?.output ?? '',
        /DEBUG \[Locks\] Skipped NightlyReportJob\.run: it runs on another instance/,
      );
      assert.doesNotMatch(other?.output ?? '', /ERROR|WARN/);
      // Both name the store at start.
      for (const pod of pods) {
        assert.match(pod.output, /LOG \[LocksModule\] LocksStorage: PostgresLockStore/);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t1067] the store the application writes passes the contract of @nestjs/locks/testing, the concurrent cases included', async () => {
    const exit = await exitOf('official', 'contract.main', stage.env('0 2 * * *'), 120_000);
    assert.equal(exit.code, 0, exit.output);
    const result = JSON.parse(exit.output.trim().split('\n').at(-1) ?? '') as {
      passed: string[];
      failed: { name: string; error: string }[];
    };
    assert.deepEqual(result.failed, []);
    assert.ok(result.passed.length > 10, JSON.stringify(result.passed));
  }, 150_000);

  test(
    '[nvl-t1068] the store forgotten: under test both pods run the night with one log line each; as production the start is refused until allowInMemoryStorage is set, which takes no reason',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const pods = await stage.officialPods('memory.main', 2, stage.env(night.pattern));
      await Stage.until(night.at, 2_000);
      const rows = await stage.rows('nest-locks');
      assert.equal(rows.length, 2, JSON.stringify(rows));
      assert.equal(new Set(rows.map((r) => r.pid)).size, 2);
      for (const pod of pods) {
        // A log line, not a warning: the level of every other line at start.
        assert.match(
          pod.output,
          /LOG \[LocksModule\] LocksStorage: InMemoryLockStore \(the default: locks exclude callers in this process only, and are lost on restart\)/,
        );
        assert.doesNotMatch(pod.output, /WARN|ERROR/);
      }
      await stage.stop();
      await stage.clear();
      const production = { NODE_ENV: 'production' };
      const exit = await exitOf('official', 'memory.main', stage.env('0 2 * * *', production));
      assert.notEqual(exit.code, 0);
      assert.match(
        exit.output,
        /Error: LocksStorage: no LockStore is registered, and NODE_ENV is "production": in memory, a lock only excludes callers in this process, so every instance of the app would take the same lock and run the same job\. Implement LockStore in a provider that injects LocksStorage and calls `storage\.registerSource\(this\)` in its constructor, or set `allowInMemoryStorage: true`/,
      );
      // With the option it starts in production: one report per pod again, and no word of it.
      const again = Stage.nightIn(AHEAD_MS);
      const allowed = await stage.officialPods(
        'memory.main',
        2,
        stage.env(again.pattern, { ...production, LOCKS_ALLOW_MEMORY: 'true' }),
      );
      await Stage.until(again.at, 2_000);
      const twice = await stage.rows('nest-locks');
      assert.equal(twice.length, 2, JSON.stringify(twice));
      for (const pod of allowed) {
        assert.doesNotMatch(pod.output, /WARN|ERROR/);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1069] the pod that runs the night dies, defaults: nobody runs it again; the lease of the dead pod holds the job until it runs out, and the pod that lives says nothing',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern, { SAMPLE_WORK_MS: '4000' });
      const pods = await stage.officialPods('main', 2, env);
      await Stage.until(night.at, 1_000);
      const [row] = await stage.rows('nest-locks');
      assert.ok(row !== undefined);
      process.kill(row.pid, 'SIGKILL');
      await Stage.until(night.at, 7_000);
      const rows = await stage.rows('nest-locks');
      assert.equal(rows.length, 1, JSON.stringify(rows));
      assert.equal(rows[0]?.endedAt, null);
      const alive = pods.filter((p) => p.isRunning);
      assert.equal(alive.length, 1);
      // Only the debug line of the skipped time: nothing about the run of the dead pod.
      const lines = (alive[0]?.output ?? '')
        .split('\n')
        .filter((line) => line.includes('NightlyReportJob') || /WARN|ERROR/.test(line));
      assert.deepEqual(
        lines.map((line) => line.replace(/^.*(DEBUG|LOG|WARN|ERROR) +/, '$1 ')),
        ['DEBUG [Locks] Skipped NightlyReportJob.run: it runs on another instance'],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1070] the times after the owner died: the other pod takes the job over at its first time after the lease ran out (up to 30 s), the times before it are skipped',
    async () => {
      // A report every four seconds stands for the nights; the first one loses its pod.
      const env = stage.env('*/4 * * * * *', { SAMPLE_WORK_MS: '1500' });
      const pods = await stage.officialPods('main', 2, env);
      const [first] = await until(
        () => stage.rows('nest-locks'),
        (r) => r.length > 0,
        8_000,
      );
      assert.ok(first !== undefined);
      process.kill(first.pid, 'SIGKILL');
      const rows = await until(
        () => stage.rows('nest-locks'),
        (r) => r.some((row) => row.pid !== first.pid && row.endedAt !== null),
        LEASE_MS + 15_000,
      );
      const later = rows.filter((r) => r.pid !== first.pid);
      assert.ok(later.length > 0, JSON.stringify(rows));
      assert.equal(rows[0]?.endedAt, null);
      // The lease was renewed at most a third of its time before the kill: 20 to 30 s of times
      // are skipped, where Leyyo's other pod runs the next time (nvl-t596).
      const gapMs = (later[0]?.night.getTime() ?? 0) - first.night.getTime();
      assert.ok(gapMs >= 16_000 && gapMs <= LEASE_MS + 4_000, String(gapMs));
      // The new owner has a higher token, so a write of the dead owner would be refused.
      assert.ok(Number(later[0]?.fence) > Number(first.fence), JSON.stringify(rows));
      const alive = pods.find((p) => p.isRunning);
      assert.equal((alive?.output.match(LEASE_LINE) ?? []).length, 1, alive?.output);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1071] a run longer than its interval, two pods: no run on top of a run on any pod; the times in between are skipped with a debug line',
    async () => {
      const env = stage.env('*/2 * * * * *', { SAMPLE_WORK_MS: '5000' });
      const pods = await stage.officialPods('main', 2, env);
      await Stage.until(new Date(), 13_000);
      await stage.stop();
      const rows = await stage.rows('nest-locks');
      assert.ok(rows.length >= 2, JSON.stringify(rows));
      rows.forEach((a, index) => {
        assert.ok(!rows.slice(index + 1).some((b) => Stage.isOverlap(a, b)), JSON.stringify(rows));
      });
      // The owner skips the times while its run holds the lock; the debug level of Nest's
      // default logger shows it. Nothing is kept: the skip is a line, not a record.
      const owner = pods.find((p) => (p.output.match(LEASE_LINE) ?? []).length === 1);
      assert.match(
        owner?.output ?? '',
        /DEBUG \[Locks\] Skipped NightlyReportJob\.run: a run is still in progress/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1072] a time missed while every pod was down: skipped, as on the other NestJS rows',
    async () => {
      const pattern = '*/3 * * * * *';
      const env = stage.env(pattern);
      await stage.officialPods('main', 2, env);
      const [ran] = await until(
        () => stage.rows('nest-locks'),
        (r) => r.length > 0,
        8_000,
      );
      assert.ok(ran !== undefined);
      await Stage.until(ran.night, 1_000);
      await stage.stop();
      const downAt = Date.now();
      await Stage.until(new Date(downAt), 7_000);
      const upAt = Date.now();
      await stage.officialPods('main', 2, env);
      const rows = await until(
        () => stage.rows('nest-locks'),
        (r) => r.some((row) => row.night.getTime() >= upAt),
        LEASE_MS + 10_000,
      );
      await stage.stop();
      assert.ok(
        rows.some((r) => r.night.getTime() >= upAt),
        JSON.stringify(rows),
      );
      const missed = rows.filter((r) => r.night.getTime() > downAt && r.night.getTime() < upAt);
      assert.deepEqual(missed, []);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1073] a night that fails and a night that went well: the failure is the line of @nestjs/schedule and the pod stays up; a good night writes no line; neither is kept',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const [failing] = await stage.officialPods(
        'main',
        1,
        stage.env(night.pattern, { SAMPLE_FAIL: 'yes' }),
      );
      assert.ok(failing !== undefined);
      await Stage.until(night.at, 1_500);
      assert.match(
        failing.output,
        /ERROR \[Scheduler\] ServiceUnavailableException: the mail server refused the report/,
      );
      assert.ok(failing.isRunning);
      await stage.stop();
      await stage.clear();
      const good = Stage.nightIn(AHEAD_MS);
      const [pod] = await stage.officialPods('main', 1, stage.env(good.pattern));
      assert.ok(pod !== undefined);
      await Stage.until(good.at, 1_500);
      assert.equal((await stage.rows('nest-locks')).length, 1);
      // The lease line once, at the first time; nothing per run.
      assert.equal((pod.output.match(LEASE_LINE) ?? []).length, 1);
      assert.doesNotMatch(pod.output, /finished|succeeded|Skipped|WARN|ERROR/);
    },
    TEST_TIMEOUT_MS,
  );
});
