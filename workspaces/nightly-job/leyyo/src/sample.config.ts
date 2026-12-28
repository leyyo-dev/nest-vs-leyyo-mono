import { Config, Field } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** What the scenario suite sets for a run (`SAMPLE_*`); the defaults are the production values. */
@Config(FQN.of('SampleConfig'), { prefix: 'SAMPLE' })
export class SampleConfig {
  /** `SAMPLE_PATTERN`: when the report runs; the suite moves it to a time a few seconds ahead. */
  @Field('leyyo.core.PlainText')
  pattern = '0 2 * * *';
  /** `SAMPLE_TABLE`: the table the report writes a row per run into. */
  @Field('leyyo.core.PlainText')
  table = 'nightly_job_runs';
  /** `SAMPLE_WORK_MS`: how long a run takes. */
  @Field('leyyo.core.Integer')
  workMs = 0;
  /** `SAMPLE_FAIL`: `yes` makes every run fail, as a report whose mail server is down. */
  @Field('leyyo.core.PlainText')
  fail = 'no';
}
