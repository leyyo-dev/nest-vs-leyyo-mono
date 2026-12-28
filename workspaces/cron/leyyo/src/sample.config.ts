import { Config, Field } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The scenario run the application takes part in (`SAMPLE_*`), set by the scenario suite. */
@Config(FQN.of('SampleConfig'), { prefix: 'SAMPLE' })
export class SampleConfig {
  /** `SAMPLE_RUN`: tags the rows this run writes, so runs never count each other's rows. */
  @Field('leyyo.core.PlainText')
  run = 'local';
}
