// A script, no server: prints when `0 2 * * *` in Europe/Berlin is due around the two clock changes
// of 2027, as the timing provider of the scheduler answers (`nextDue` of croner).
import './leyyo/guard.ts';
import { CronerProvider } from '@leyyo/scheduler-croner';

const provider = CronerProvider.create().attach();
const nights = (from: string): string[] => {
  const times: string[] = [];
  let after = new Date(from);
  for (let index = 0; index < 3; index++) {
    const next = provider.nextDue('0 2 * * *', 'Europe/Berlin', after);
    if (next === undefined) {
      break;
    }
    times.push(next.toISOString());
    after = next;
  }
  return times;
};

console.log(
  JSON.stringify({
    spring: nights('2027-03-26T12:00:00Z'),
    autumn: nights('2027-10-29T12:00:00Z'),
  }),
);
