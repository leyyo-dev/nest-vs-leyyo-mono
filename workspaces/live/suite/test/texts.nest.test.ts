// Part B on NestJS: nestjs-i18n reads the texts from a folder and watches it.
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { PODS, startNestPods, TEST_TIMEOUT_MS, type Pod } from './pods.ts';

/** A folder of texts per process, copied from the build: a pod has its own file system. */
const foldersOf = (): Record<Pod, string> => {
  const root = mkdtempSync(join(tmpdir(), 'nvl-live-texts-'));
  const folders = { 'pod-a': join(root, 'pod-a/'), 'pod-b': join(root, 'pod-b/') };
  for (const pod of PODS) {
    cpSync(join(apps.folderOf('nest'), 'dist/assets/i18n'), folders[pod], { recursive: true });
  }
  return folders;
};

/** The message of the locked order and of the quantity that is too small, in a language. */
const messagesOf = async (app: ShopApp, language: string): Promise<[unknown, unknown]> => {
  const headers = { 'Accept-Language': language };
  const [locked, invalid] = await Promise.all([
    app.send({ method: 'PATCH', path: '/orders/o-7', body: { quantity: 1 }, headers }),
    app.send({ method: 'PATCH', path: '/orders/o-1', body: { quantity: 0 }, headers }),
  ]);
  assert.deepEqual([locked.status, invalid.status], [409, 400]);
  return [
    (locked.body as { message: unknown }).message,
    (invalid.body as { message: { constraints: Record<string, string> }[] }).message.flatMap((m) =>
      Object.values(m.constraints),
    ),
  ];
};

describe('texts changed while running: NestJS with nestjs-i18n', () => {
  test(
    '[nvl-t294] nestjs-i18n: a text file changed on the disk of one process shows in its next answers, in the language of the caller; the other process keeps the old texts until its own files change',
    async () => {
      const folders = foldersOf();
      const pods = await startNestPods('main', (pod) => ({ I18N_PATH: folders[pod] }));
      try {
        for (const pod of PODS) {
          assert.deepEqual(await messagesOf(pods.of(pod), 'tr'), [
            'Sipariş o-7 kilitli',
            ['quantity en az 1 olmalı'],
          ]);
          assert.deepEqual(await messagesOf(pods.of(pod), 'en'), [
            'Order o-7 is locked',
            ['quantity must not be less than 1'],
          ]);
        }
        const write = (pod: Pod): void => {
          writeFileSync(
            join(folders[pod], 'tr/errors.json'),
            JSON.stringify({ ORDER_LOCKED: 'Sipariş {orderId} paketleniyor' }),
          );
          writeFileSync(
            join(folders[pod], 'en/errors.json'),
            JSON.stringify({ ORDER_LOCKED: 'Order {orderId} is being packed' }),
          );
          writeFileSync(
            join(folders[pod], 'tr/validation.json'),
            JSON.stringify({ MIN: 'En az {constraints.0} alın' }),
          );
          writeFileSync(
            join(folders[pod], 'en/validation.json'),
            JSON.stringify({ MIN: 'Take {constraints.0} or more' }),
          );
        };
        write('pod-a');
        const tr = await until(
          () => messagesOf(pods.of('pod-a'), 'tr'),
          (m) => m[0] === 'Sipariş o-7 paketleniyor',
          10_000,
        );
        assert.deepEqual(tr, ['Sipariş o-7 paketleniyor', ['En az 1 alın']]);
        assert.deepEqual(await messagesOf(pods.of('pod-a'), 'en'), [
          'Order o-7 is being packed',
          ['Take 1 or more'],
        ]);
        // No push: nobody told the other process, and it has no route or channel to be told on.
        assert.deepEqual(await messagesOf(pods.of('pod-b'), 'tr'), [
          'Sipariş o-7 kilitli',
          ['quantity en az 1 olmalı'],
        ]);
        write('pod-b');
        const later = await until(
          () => messagesOf(pods.of('pod-b'), 'tr'),
          (m) => m[0] === 'Sipariş o-7 paketleniyor',
          10_000,
        );
        assert.deepEqual(later, ['Sipariş o-7 paketleniyor', ['En az 1 alın']]);
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t295] nestjs-i18n: a text that lost its placeholder is served as it is and a placeholder nobody fills is served empty; a file that is not JSON is ignored with an error line and the old texts stay',
    async () => {
      const folders = foldersOf();
      const pods = await startNestPods('main', (pod) => ({ I18N_PATH: folders[pod] }));
      const a = pods.of('pod-a');
      try {
        writeFileSync(
          join(folders['pod-a'], 'tr/errors.json'),
          JSON.stringify({ ORDER_LOCKED: 'Bu sipariş kilitli' }),
        );
        writeFileSync(
          join(folders['pod-a'], 'en/errors.json'),
          JSON.stringify({ ORDER_LOCKED: 'This order is locked {orderNo}' }),
        );
        const tr = await until(
          () => messagesOf(a, 'tr'),
          (m) => m[0] === 'Bu sipariş kilitli',
          10_000,
        );
        assert.equal(tr[0], 'Bu sipariş kilitli');
        assert.equal((await messagesOf(a, 'en'))[0], 'This order is locked ');
        // A change that cannot be read: refused, and the next good one applies.
        writeFileSync(join(folders['pod-a'], 'tr/errors.json'), '{ "ORDER_LOCKED": ');
        await new Promise((resolve) => {
          setTimeout(resolve, 2_000);
        });
        assert.equal((await messagesOf(a, 'tr'))[0], 'Bu sipariş kilitli');
        assert.equal(a.isRunning, true);
        writeFileSync(
          join(folders['pod-a'], 'tr/errors.json'),
          JSON.stringify({ ORDER_LOCKED: 'Sipariş {orderId} kilitli' }),
        );
        const mended = await until(
          () => messagesOf(a, 'tr'),
          (m) => m[0] === 'Sipariş o-7 kilitli',
          5_000,
        );
        assert.equal(mended[0], 'Sipariş o-7 kilitli');
        assert.match(
          a.output,
          /ERROR \[I18nAbstractLoader\] Error while parsing i18n translations\. Ignoring this change\.\n.*I18nError: Error parsing translation file ".*tr\/errors\.json": Invalid JSON file\. Please check your JSON syntax\./,
        );
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
