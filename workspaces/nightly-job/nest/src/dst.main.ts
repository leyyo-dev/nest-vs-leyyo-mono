// A script, no server: prints when `0 2 * * *` in Europe/Berlin is due around the two clock changes
// of 2027, as `cron`, the library under `@Cron`, answers.
import { CronTime } from 'cron';

const time = new CronTime('0 2 * * *', 'Europe/Berlin');
const nights = (from: string): string[] => {
  const times: string[] = [];
  let after = new Date(from);
  for (let index = 0; index < 3; index++) {
    after = time.getNextDateFrom(after, 'Europe/Berlin').toJSDate();
    times.push(after.toISOString());
  }
  return times;
};

console.log(
  JSON.stringify({
    spring: nights('2027-03-26T12:00:00Z'),
    autumn: nights('2027-10-29T12:00:00Z'),
  }),
);
