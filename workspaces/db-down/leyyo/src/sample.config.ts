import { Config, Field } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The scenario run the application takes part in (`SAMPLE_*`), set by the scenario suite. */
@Config(FQN.of('SampleConfig'), { prefix: 'SAMPLE' })
export class SampleConfig {
  /** `SAMPLE_SCHEMA`: the schema of the bikes, one per test file of the suite. */
  @Field('leyyo.core.PlainText')
  schema = 'nvl_db_down';
}
