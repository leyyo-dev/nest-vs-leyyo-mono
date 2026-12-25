// A job every night at 02:00 that must run once across the pods (`ly-postgres`, `SQL_POSTGRES_*`;
// skipped without it). Nobody waits for 02:00: each scenario moves the daily pattern to a time a
// few seconds ahead on the clock of Europe/Istanbul (`SAMPLE_PATTERN`), starts real processes of
// the built applications as the pods, and reads what they wrote into PostgreSQL. That every tick
// of a `@Cron` job runs on every replica is samples-t18 of `workspaces/cron`; here it is the
// starting point, not the result.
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
/** A heartbeat short enough to see three missed beats in a test (10 s by default). */
const BEAT = { SCHEDULER_HEARTBEAT_MS: '300' };

let pool: pg.Pool;
let stage: Stage;

/**
 * A warning about the environment the suite was started in, not about the night: the missing
 * `DEPLOY_ENV`, or a key of another topic's server (`CACHE_REDIS_URL` …) that matches no config
 * field of this application.
 */
const isOfTheEnvironment = (line: string): boolean =>
  line.includes('DEPLOY_ENV') || line.includes('leyyo.core.config.unmatched');

describe.skipIf(HOST === undefined)('a nightly job across pods', () => {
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
    '[nvl-t582] the night on the clock of Europe/Istanbul, two pods, each as documented: Nest runs it on both, Leyyo on one',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      // The processes run in UTC; the night is on the clock of the job's time zone.
      const env = stage.env(night.pattern, { TZ: 'UTC' });
      const [, pods] = await Promise.all([
        stage.pods('nest', 'main', 2, env),
        stage.pods('leyyo', 'main', 2, env),
      ]);
      await Stage.until(night.at, 2_000);
      const nest = await stage.rows('nest');
      const leyyo = await stage.rows('leyyo');
      // Both were due at the instant the pattern names in the time zone of the job.
      assert.deepEqual(
        [...new Set(nest.map((r) => r.night.toISOString()))],
        [night.at.toISOString()],
      );
      assert.deepEqual(
        leyyo.map((r) => r.night.toISOString()),
        [night.at.toISOString()],
      );
      assert.equal(nest.length, 2, JSON.stringify(nest));
      assert.equal(new Set(nest.map((r) => r.pid)).size, 2);
      assert.equal(leyyo.length, 1, JSON.stringify(leyyo));
      assert.ok(nest.every((r) => r.endedAt !== null) && leyyo[0]?.endedAt !== null);
      // The Leyyo pod that did not get the night writes nothing about it.
      const quiet = pods.filter((p) => !p.output.includes('"message":"run finished"'));
      assert.equal(quiet.length, 1);
      assert.doesNotMatch(quiet[0]?.output ?? '', /"runId"|"level":"error"/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t583] Nest with a lock in PostgreSQL written by hand: one pod gets the night, one report',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      await stage.pods('nest', 'locked.main', 2, stage.env(night.pattern));
      await Stage.until(night.at, 2_000);
      const rows = await stage.rows('nest');
      const claims = await stage.claims();
      assert.equal(rows.length, 1, JSON.stringify(rows));
      assert.equal(claims.length, 1, JSON.stringify(claims));
      assert.equal(claims[0]?.pid, rows[0]?.pid);
      assert.equal(claims[0]?.night.toISOString(), night.at.toISOString());
    },
    TEST_TIMEOUT_MS,
  );

  test('[nvl-t584] Nest on pg-boss (the community row), two pods: one report, inside the minute it was due', async () => {
    // pg-boss times by the minute: five fields, and its monitor sends the job inside the minute.
    const night = Stage.minuteIn(15_000);
    await stage.pods('nest', 'boss.main', 2, stage.env(night.pattern));
    await Stage.until(night.at, 0);
    const rows = await until(
      () => stage.rows('nest'),
      (r) => r.length > 0,
      70_000,
    );
    await Stage.until(new Date(), 3_000);
    const all = await stage.rows('nest');
    assert.equal(rows.length, 1, JSON.stringify(rows));
    assert.equal(all.length, 1, JSON.stringify(all));
    const lateMs = (all[0]?.startedAt.getTime() ?? 0) - night.at.getTime();
    assert.ok(lateMs >= 0 && lateMs < 60_000, String(lateMs));
    assert.ok(all[0]?.endedAt !== null);
  }, 150_000);

  test(
    '[nvl-t585] Leyyo without the shared store (forgotten): under test both pods run the night and each warns once; as production the start is refused until a reason is stated',
    async () => {
      const loudOf = (output: string): string[] =>
        output
          .split('\n')
          .filter((line) => /"level":"(warn|error)"/.test(line) && !isOfTheEnvironment(line));
      // The suite's own environment (`NODE_ENV=test`): the night runs once per pod, and each pod
      // says so once at start, in a developer warning whose fix is the line to add.
      const night = Stage.nightIn(AHEAD_MS);
      const pods = await stage.pods('leyyo', 'memory.main', 2, stage.env(night.pattern));
      await Stage.until(night.at, 2_000);
      const rows = await stage.rows('leyyo');
      assert.equal(rows.length, 2, JSON.stringify(rows));
      assert.equal(new Set(rows.map((r) => r.pid)).size, 2);
      for (const pod of pods) {
        assert.match(pod.output, /"message":"scheduler opened","fields":\{"store":"memory"/);
        const loud = loudOf(pod.output);
        assert.equal(loud.length, 1, JSON.stringify(loud));
        assert.match(
          loud[0] ?? '',
          /"level":"warn","logger":"leyyo\.core\.DeveloperWarning".*"code":"leyyo\.scheduler\.memory".*"message":"The scheduler store main keeps its runs in memory"/,
        );
        assert.match(
          loud[0] ?? '',
          /"fix":"Attach a store: SchedulerRecords\.create\('main'\)\.configure\(\{ store: 'main' \}\)\.attach\(\) of @leyyo\/scheduler-records\."/,
        );
      }
      await stage.stop();
      await stage.clear();
      // The same entry as a deployment states itself: no pod starts, so no night runs twice.
      const production = { DEPLOY_ENV: 'production', NODE_ENV: 'production' };
      const exit = await exitOf('leyyo', 'memory.main', stage.env('0 2 * * *', production));
      assert.notEqual(exit.code, 0);
      assert.match(exit.output, /"code":"leyyo\.scheduler\.memory-refused"/);
      assert.match(
        exit.output,
        /"message":"The scheduler store main would keep its runs in memory in production"/,
      );
      // Since `@leyyo/scheduler` 2.0.66 the fix leads with the one line of a single pod, then the
      // shared store for several pods.
      assert.ok(
        exit.output.includes(
          `"fix":"For an application that runs one pod, state why memory is fine; one line is enough:\\nSCHEDULER_MEMORY_REASON='one pod'\\n(or schedulers.attachMemory('main', { memory: { reason: 'one pod' } })). With several pods, attach a shared store: SchedulerRecords.create('main').configure({ store: 'main' }).attach() of @leyyo/scheduler-records."`,
        ),
        exit.output,
      );
      assert.doesNotMatch(exit.output, /"message":"scheduler opened"/);
      // With a stated reason it starts in production: one report per pod again, and each pod
      // warns once: the reason as given, one pod only, and that the reason cannot be checked.
      const again = Stage.nightIn(AHEAD_MS);
      const excused = await stage.pods(
        'leyyo',
        'memory.main',
        2,
        stage.env(again.pattern, { ...production, SCHEDULER_MEMORY_REASON: 'a single pod' }),
      );
      await Stage.until(again.at, 2_000);
      const twice = await stage.rows('leyyo');
      assert.equal(twice.length, 2, JSON.stringify(twice));
      assert.equal(new Set(twice.map((r) => r.pid)).size, 2);
      for (const pod of excused) {
        const loud = loudOf(pod.output);
        assert.equal(loud.length, 1, JSON.stringify(loud));
        assert.match(
          loud[0] ?? '',
          /"code":"leyyo\.scheduler\.memory\.exception".*"message":"The scheduler store main keeps its runs in memory in production: run one pod only, as every pod runs every job","params":\{"name":"main","environment":"production","reason":"a single pod","hint":"The reason is taken as given and cannot be checked: two pods with it run the nightly job twice, each with this one warning\."\}\}/,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t586] Leyyo without the shared store and a job that asks for a takeover: the start fails and names the store to attach; as production the memory store is refused first, and with a stated reason the job is refused again',
    async () => {
      const exit = await exitOf('leyyo', 'memory-recover.main', stage.env('0 2 * * *'));
      assert.notEqual(exit.code, 0);
      assert.match(exit.output, /"code":"leyyo\.scheduler\.at-least-once-without-store"/);
      assert.match(
        exit.output,
        /"message":"RecoveringReportScheduler is at least once, and the store is not shared"/,
      );
      // The fix is the line of the README; it named a replaced package on 2.0.42 and a function
      // that is gone (`recordsSchedulerStore`) until 2.0.58.
      assert.match(
        exit.output,
        /"fix":"Attach a shared store in the setup: SchedulerRecords\.create\(\)\.configure\(\{ store: 'main' \}\)\.attach\(\) of @leyyo\/scheduler-records; or leave delivery out for at most once\."/,
      );
      assert.doesNotMatch(exit.output, /scheduler-sql|recordsSchedulerStore/);
      // Outside development and test the memory store itself stops the start, before the job is looked at.
      const production = await exitOf(
        'leyyo',
        'memory-recover.main',
        stage.env('0 2 * * *', { DEPLOY_ENV: 'production', NODE_ENV: 'production' }),
      );
      assert.notEqual(production.code, 0);
      assert.match(production.output, /"code":"leyyo\.scheduler\.memory-refused"/);
      assert.doesNotMatch(production.output, /at-least-once-without-store/);
      // With a stated reason the memory store passes with its warning, and the job stops the
      // start as under test: a reason does not make memory a shared store.
      const excused = await exitOf(
        'leyyo',
        'memory-recover.main',
        stage.env('0 2 * * *', {
          DEPLOY_ENV: 'production',
          NODE_ENV: 'production',
          SCHEDULER_MEMORY_REASON: 'a single pod',
        }),
      );
      assert.notEqual(excused.code, 0);
      assert.match(
        excused.output,
        /"level":"warn"[^\n]*"code":"leyyo\.scheduler\.memory\.exception"[^\n]*"reason":"a single pod"/,
      );
      assert.doesNotMatch(excused.output, /"code":"leyyo\.scheduler\.memory-refused"/);
      assert.match(excused.output, /"code":"leyyo\.scheduler\.at-least-once-without-store"/);
      assert.match(
        excused.output,
        /"message":"RecoveringReportScheduler is at least once, and the store is not shared","params":\{"jobs":\["RecoveringReportScheduler"\],"store":"memory"/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t587] the pod that runs the night dies, defaults: nobody runs it again on either side; the Leyyo pod that lives closes the run as abandoned and warns',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern, { ...BEAT, SAMPLE_WORK_MS: '4000' });
      const [, pods] = await Promise.all([
        stage.pods('nest', 'locked.main', 2, env),
        stage.pods('leyyo', 'main', 2, env),
      ]);
      await Stage.until(night.at, 1_000);
      for (const framework of ['nest', 'leyyo'] as const) {
        const [row] = await stage.rows(framework);
        assert.ok(row !== undefined, framework);
        // The pod is one this scenario started; it is killed as an OOM kill would.
        process.kill(row.pid, 'SIGKILL');
      }
      // Well past three beats and past the four seconds of the work.
      await Stage.until(night.at, 7_000);
      for (const framework of ['nest', 'leyyo'] as const) {
        const rows = await stage.rows(framework);
        assert.equal(rows.length, 1, JSON.stringify(rows));
        assert.equal(rows[0]?.endedAt, null);
      }
      // Nest: the claim of the dead pod stays, so the night stays taken.
      assert.equal((await stage.claims()).length, 1);
      // Leyyo: the pod that lives closed the record of the run as `abandoned` once its lease ran
      // out; the night is still lost, and the history says so.
      const records = await stage.records();
      assert.deepEqual(
        records.map((r) => [r.status, r.trigger]),
        [['abandoned', 'schedule']],
      );
      // It says so once, in a warning that names the job, the run and the dead pod.
      const alive = pods.filter((p) => p.isRunning);
      assert.equal(alive.length, 1);
      const loud = (alive[0]?.output ?? '')
        .split('\n')
        .filter((line) => /"level":"(warn|error)"/.test(line) && !isOfTheEnvironment(line));
      assert.equal(loud.length, 1, JSON.stringify(loud));
      assert.match(
        loud[0] ?? '',
        /"level":"warn".*"message":"run of a dead pod abandoned, its lease ran out","fields":\{"job":"NightlyReportScheduler","runId":"[^"]+","pod":"[^"]+","leaseEndedAt":"[^"]+"/,
      );
      assert.ok((loud[0] ?? '').includes(`"pod":"${records[0]?.pod ?? ''}"`), loud[0]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t588] the pod that runs the night dies, Leyyo with delivery at-least-once: the other pod takes the run over and ends it',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern, { ...BEAT, SAMPLE_WORK_MS: '2000' });
      await stage.pods('leyyo', 'recover.main', 2, env);
      await Stage.until(night.at, 800);
      const [first] = await stage.rows('leyyo');
      assert.ok(first !== undefined);
      process.kill(first.pid, 'SIGKILL');
      const rows = await until(
        () => stage.rows('leyyo'),
        (r) => r.length === 2 && r[1]?.endedAt != null,
        15_000,
      );
      assert.equal(rows.length, 2, JSON.stringify(rows));
      assert.equal(rows[0]?.endedAt, null);
      assert.notEqual(rows[1]?.pid, first.pid);
      assert.equal(rows[1]?.trigger, 'takeover');
      assert.equal(rows[1].night.toISOString(), night.at.toISOString());
      assert.ok(rows[1].endedAt !== null);
      const records = await until(
        () => stage.records(),
        (r) => r.length === 2 && r[1]?.status === 'success',
        5_000,
      );
      assert.deepEqual(
        records.map((r) => [r.status, r.trigger]),
        [
          ['taken-over', 'schedule'],
          ['success', 'takeover'],
        ],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t589] the pod that runs the night dies, Nest as documented: the other pod was running its own copy anyway and ends it',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern, { SAMPLE_WORK_MS: '2000' });
      await stage.pods('nest', 'main', 2, env);
      await Stage.until(night.at, 800);
      const [first] = await stage.rows('nest');
      assert.ok(first !== undefined);
      process.kill(first.pid, 'SIGKILL');
      await Stage.until(night.at, 4_000);
      const rows = await stage.rows('nest');
      assert.equal(rows.length, 2, JSON.stringify(rows));
      assert.deepEqual(
        rows.map((r) => (r.pid === first.pid ? r.endedAt : r.endedAt !== null)),
        rows.map((r) => (r.pid === first.pid ? null : true)),
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t590] a time missed while every pod was down: skipped on Nest and by default on Leyyo; with misfirePolicy run-once one Leyyo pod runs the latest one at start',
    async () => {
      // A report every three seconds stands for the nights; the pods are down for two of them.
      const pattern = '*/3 * * * * *';
      const env = stage.env(pattern);
      const missed = async (
        framework: 'nest' | 'leyyo',
        entry: string,
      ): Promise<{ trigger: string; night: Date }[]> => {
        await stage.clear();
        await stage.pods(framework, entry, 2, env);
        const [ran] = await until(
          () => stage.rows(framework),
          (r) => r.length > 0,
          8_000,
        );
        assert.ok(ran !== undefined, framework);
        // The pods are stopped a second after the time they ran, clear of a run: a stop at the
        // end of a run is not what this scenario measures (README, "Fixed since the first
        // measurement": up to 2026-12-11 such a Leyyo pod could leave the lock held).
        await Stage.until(ran.night, 1_000);
        await stage.stop();
        const downAt = Date.now();
        await Stage.until(new Date(downAt), 7_000);
        const upAt = Date.now();
        await stage.pods(framework, entry, 2, env);
        // Up again: wait for the first time of the pattern after the start, and on the entry that
        // recovers also for its run of the missed time: under load the pods start late, and a
        // run of the pattern can be written before the one made at the start.
        const isRecovering = entry.includes('recover');
        const rows = await until(
          () => stage.rows(framework),
          (r) =>
            r.some((row) => row.night.getTime() >= upAt) &&
            (!isRecovering || r.some((row) => row.trigger === 'misfire')),
          8_000,
        );
        await stage.stop();
        assert.ok(
          rows.some((r) => r.night.getTime() >= upAt),
          JSON.stringify(rows),
        );
        return rows
          .filter((r) => r.night.getTime() > downAt && r.night.getTime() < upAt)
          .map((r) => ({ trigger: r.trigger, night: r.night }));
      };
      assert.deepEqual(await missed('nest', 'main'), []);
      assert.deepEqual(await missed('leyyo', 'main'), []);
      const made = await missed('leyyo', 'recover.main');
      assert.equal(made.length, 1, JSON.stringify(made));
      assert.equal(made[0]?.trigger, 'misfire');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t591] a run longer than its interval: Nest starts the next on top of it, also across pods with waitForCompletion; Leyyo skips the time and records why',
    async () => {
      const pattern = '*/2 * * * * *';
      const env = stage.env(pattern, { ...BEAT, SAMPLE_WORK_MS: '5000' });
      const overlaps = async (framework: 'nest' | 'leyyo'): Promise<number> => {
        const rows = await stage.rows(framework);
        assert.ok(rows.length >= 2, JSON.stringify(rows));
        let count = 0;
        rows.forEach((a, index) => {
          count += rows.slice(index + 1).filter((b) => Stage.isOverlap(a, b)).length;
        });
        return count;
      };
      // One pod as documented: the next run starts while the last one works.
      await stage.pods('nest', 'main', 1, env);
      await Stage.until(new Date(), 9_000);
      await stage.stop();
      assert.ok((await overlaps('nest')) > 0);
      // waitForCompletion: no run on a run inside a pod, but the two pods know nothing of each other.
      await stage.clear();
      await stage.pods('nest', 'waiting.main', 2, env);
      await Stage.until(new Date(), 9_000);
      await stage.stop();
      const waiting = await stage.rows('nest');
      const ofPod = (pid: number): typeof waiting => waiting.filter((r) => r.pid === pid);
      for (const pid of new Set(waiting.map((r) => r.pid))) {
        const own = ofPod(pid);
        own.forEach((a, index) => {
          assert.ok(!own.slice(index + 1).some((b) => Stage.isOverlap(a, b)), JSON.stringify(own));
        });
      }
      assert.ok((await overlaps('nest')) > 0);
      // Leyyo, two pods: one run at a time across the pods; the times in between are `skipped`.
      await stage.pods('leyyo', 'main', 2, env);
      await Stage.until(new Date(), 13_000);
      await stage.stop();
      assert.equal(await overlaps('leyyo'), 0);
      const records = await stage.records();
      const skipped = records.filter((r) => r.status === 'skipped');
      assert.ok(skipped.length >= 2, JSON.stringify(records));
      assert.ok(skipped.every((r) => r.skipReason === 'overlap'));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t592] a night that fails: both log the error and stay up; Leyyo also keeps the failed run with its error',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern, { SAMPLE_FAIL: 'yes' });
      const [[nest], [leyyo]] = await Promise.all([
        stage.pods('nest', 'main', 1, env),
        stage.pods('leyyo', 'main', 1, env),
      ]);
      assert.ok(nest !== undefined && leyyo !== undefined);
      await Stage.until(night.at, 1_500);
      assert.match(
        nest.output,
        /ERROR \[Scheduler\] ServiceUnavailableException: the mail server refused the report/,
      );
      assert.match(
        leyyo.output,
        /"level":"error","logger":"NightlyReportScheduler","message":"handler failed".*"name":"velo\.shop\.ReportFailedError","message":"the mail server refused the report"/,
      );
      assert.ok(nest.isRunning && leyyo.isRunning);
      const records = await stage.records();
      assert.equal(records.length, 1, JSON.stringify(records));
      assert.equal(records[0]?.status, 'failed');
      assert.equal(records[0].scheduledAt, night.at.toISOString());
      assert.match(JSON.stringify(records[0].error), /ReportFailedError/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t593] a night that went well: Nest writes no line and keeps nothing; Leyyo logs the run and keeps its record',
    async () => {
      const night = Stage.nightIn(AHEAD_MS);
      const env = stage.env(night.pattern);
      const [[nest], [leyyo]] = await Promise.all([
        stage.pods('nest', 'main', 1, env),
        stage.pods('leyyo', 'main', 1, env),
      ]);
      assert.ok(nest !== undefined && leyyo !== undefined);
      await Stage.until(night.at, 1_500);
      assert.equal((await stage.rows('nest')).length, 1);
      assert.doesNotMatch(nest.output, /nightly-report|NightlyReportJob|Scheduler/);
      assert.match(
        leyyo.output,
        /"message":"run finished","fields":\{"job":"NightlyReportScheduler","runId":"[^"]+","status":"success"/,
      );
      const [record] = await stage.records();
      assert.equal(record?.status, 'success');
      assert.equal(record.trigger, 'schedule');
      assert.equal(record.scheduledAt, night.at.toISOString());
      assert.equal(typeof record.durationMs, 'number');
      assert.equal(typeof record.pod, 'string');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t594] a typing mistake in the time zone: both stop at start; Leyyo names the job and the value, Nest neither',
    async () => {
      const env = stage.env('0 2 * * *');
      const [nest, leyyo] = await Promise.all([
        exitOf('nest', 'typo.main', env),
        exitOf('leyyo', 'typo.main', env),
      ]);
      assert.notEqual(nest.code, 0);
      assert.match(nest.output, /CronError: Invalid timezone\./);
      assert.doesNotMatch(nest.output, /Istanbull|nightly-report|TypoReportJob/);
      assert.notEqual(leyyo.code, 0);
      assert.match(leyyo.output, /"code":"leyyo\.scheduler\.invalid-timezone"/);
      assert.match(
        leyyo.output,
        /"message":"Job TypoReportScheduler has an unknown time zone: Europe\/Istanbull"/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t595] 02:00 in a zone that changes its clock (Europe/Berlin, 2027): both run once on each of the two nights, at the same instants',
    async () => {
      const [nest, leyyo] = await Promise.all([
        exitOf('nest', 'dst.main'),
        exitOf('leyyo', 'dst.main'),
      ]);
      const expected = {
        // 27 March 02:00 CET; 28 March has no 02:00, the run comes at 03:00 CEST; 29 March 02:00 CEST.
        spring: [
          '2027-03-27T01:00:00.000Z',
          '2027-03-28T01:00:00.000Z',
          '2027-03-29T00:00:00.000Z',
        ],
        // 31 October has 02:00 twice; the run comes at the first, and not again an hour later.
        autumn: [
          '2027-10-30T00:00:00.000Z',
          '2027-10-31T00:00:00.000Z',
          '2027-11-01T01:00:00.000Z',
        ],
      };
      const lastLine = (output: string): unknown =>
        JSON.parse(output.trim().split('\n').at(-1) ?? '');
      assert.equal(nest.code, 0, nest.output);
      assert.equal(leyyo.code, 0, leyyo.output);
      assert.deepEqual(lastLine(nest.output), expected);
      assert.deepEqual(lastLine(leyyo.output), expected);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t596] the night after a pod died in a run, defaults: both run it; on Leyyo the dead run is recorded as abandoned beside it',
    async () => {
      // A report every four seconds stands for the nights; the first one loses its pod.
      const env = stage.env('*/4 * * * * *', { ...BEAT, SAMPLE_WORK_MS: '1500' });
      for (const [framework, entry] of [
        ['nest', 'locked.main'],
        ['leyyo', 'main'],
      ] as const) {
        await stage.pods(framework, entry, 2, env);
        const [first] = await until(
          () => stage.rows(framework),
          (r) => r.length > 0,
          8_000,
        );
        assert.ok(first !== undefined, framework);
        process.kill(first.pid, 'SIGKILL');
        const rows = await until(
          () => stage.rows(framework),
          (r) => r.some((row) => row.pid !== first.pid && row.endedAt !== null),
          12_000,
        );
        if (framework === 'leyyo') {
          // The record of the run is written after the row of the report: wait for it before the
          // pods are stopped.
          await until(
            () => stage.records(),
            (r) => r.slice(1).some((record) => record.status === 'success'),
            8_000,
          );
        }
        await stage.stop();
        const later = rows.filter((r) => r.pid !== first.pid);
        assert.ok(later.length > 0, JSON.stringify(rows));
        assert.ok(later.every((r) => r.night.getTime() > first.night.getTime()));
        assert.equal(rows[0]?.endedAt, null);
      }
      const records = await stage.records();
      assert.equal(records[0]?.status, 'abandoned');
      assert.ok(records.slice(1).some((r) => r.status === 'success'));
      assert.ok(records.every((r) => r.status !== 'running'));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t597] Leyyo with the shared store and the lock store forgotten: the start fails and names the two lock stores to attach, or canOverlap',
    async () => {
      const exit = await exitOf('leyyo', 'lockless.main', stage.env('0 2 * * *'));
      assert.notEqual(exit.code, 0);
      assert.match(exit.output, /"code":"leyyo\.scheduler\.overlap-without-lock-store"/);
      assert.match(
        exit.output,
        /"message":"NightlyReportScheduler cannot overlap, and no lock store is attached"/,
      );
      // The fix, in full: each store as the line to add, and the way out for a job that may
      // overlap. Until 2.0.62 it began with an import of `locks` the lines do not use.
      const fix =
        "Attach one in the setup, before the scheduler starts: LockRecords.create().configure({ store: 'main' }).attach() of @leyyo/lock-records (a record store, the one of the scheduler's records does), or LockCache.create().configure({ cache: 'main' }).attach() of @leyyo/lock-cache (Redis). Or let the jobs overlap: @Scheduler({ canOverlap: true }).";
      assert.ok(exit.output.includes(`"fix":${JSON.stringify(fix)}`), exit.output);
      assert.doesNotMatch(exit.output, /import \{ locks \}/);
      // Nothing of the API that is gone.
      assert.doesNotMatch(exit.output, /recordsLockStore|cacheLockStore|locks\.use/);
      // Nothing ran: the job never got a night.
      assert.deepEqual(await stage.rows('leyyo'), []);
    },
    TEST_TIMEOUT_MS,
  );
});
