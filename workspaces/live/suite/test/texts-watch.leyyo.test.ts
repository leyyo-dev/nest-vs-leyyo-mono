// Part B on Leyyo, as nestjs-i18n does it: each process reads its own text files and reads them
// again when one changes (`texts.watch()` of @leyyo/common-i18n), with no text server.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { HookServer } from './hook-server.ts';
import { PODS, PodPair, startLeyyoPod, TEST_TIMEOUT_MS, type Pod } from './pods.ts';
import { TextServer } from './text-server.ts';

/** The message of the locked order and of the quantity that is too small, in a language. */
const messagesOf = async (app: ShopApp, language: string): Promise<[unknown, unknown]> => {
  const headers = { 'Accept-Language': language };
  const [locked, invalid] = await Promise.all([
    app.send({ method: 'PATCH', path: '/orders/o-7', body: { quantity: 1 }, headers }),
    app.send({ method: 'PATCH', path: '/orders/o-1', body: { quantity: 0 }, headers }),
  ]);
  assert.deepEqual([locked.status, invalid.status], [409, 422]);
  return [
    (locked.body as { message: unknown }).message,
    (invalid.body as { items: { message: unknown }[] }).items.map((i) => i.message),
  ];
};

/**
 * A folder per process with its own copy of the text files, as a pod has its own file system: the
 * application reads the `assets` folder beside its main script, so each pod gets a main script of
 * its own that loads the built one.
 */
const podFolders = (): {
  root: string;
  entryOf: (pod: Pod) => string;
  textsOf: (pod: Pod) => string;
} => {
  const dist = join(apps.folderOf('leyyo'), 'dist');
  const name = `pods-${randomUUID()}`;
  for (const pod of PODS) {
    const folder = join(dist, name, pod);
    mkdirSync(folder, { recursive: true });
    cpSync(join(dist, 'assets'), join(folder, 'assets'), { recursive: true });
    writeFileSync(join(folder, 'main.js'), "import '../../main.js';\n");
  }
  return {
    root: join(dist, name),
    entryOf: (pod) => `${name}/${pod}/main`,
    textsOf: (pod) => join(dist, name, pod, 'assets/i18n'),
  };
};

describe('texts changed while running: Leyyo with a watch of its files', () => {
  test(
    '[nvl-t1141] Leyyo with texts.watch(): a text file changed on the disk of one process shows in its next answers, in the language of the caller; the other process keeps the old texts until its own files change',
    async () => {
      const hook = await HookServer.start();
      const text = await TextServer.start();
      const folders = podFolders();
      const start = (pod: Pod): Promise<ShopApp> =>
        startLeyyoPod(hook, text, pod, { TEXTS_WATCH_FILES: 'true' }, folders.entryOf(pod));
      const [a, b] = await Promise.all([start('pod-a'), start('pod-b')]);
      const pods = new PodPair({ 'pod-a': a, 'pod-b': b });
      try {
        for (const pod of PODS) {
          assert.deepEqual(await messagesOf(pods.of(pod), 'tr'), [
            'Sipariş o-7 kilitli',
            ['En az 1 olan bir tam sayı olmalı'],
          ]);
          assert.deepEqual(await messagesOf(pods.of(pod), 'en'), [
            'Order o-7 is locked',
            ['Must be an integer of at least 1'],
          ]);
        }
        const write = (pod: Pod): void => {
          writeFileSync(
            join(folders.textsOf(pod), 'tr.json'),
            JSON.stringify({
              'velo.shop.error': { OrderLockedError: 'Sipariş {{orderId}} paketleniyor' },
              'leyyo.core.error': { 'Integer#at-least': 'En az {{min}} alın' },
            }),
          );
          writeFileSync(
            join(folders.textsOf(pod), 'en.json'),
            JSON.stringify({
              'velo.shop.error': { OrderLockedError: 'Order {{orderId}} is being packed' },
              'leyyo.core.error': { 'Integer#at-least': 'Take {{min}} or more' },
            }),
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
        // Nobody told the other process: its files did not change.
        assert.deepEqual(await messagesOf(pods.of('pod-b'), 'tr'), [
          'Sipariş o-7 kilitli',
          ['En az 1 olan bir tam sayı olmalı'],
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
        await text.stop();
        await hook.stop();
        rmSync(folders.root, { recursive: true, force: true });
      }
    },
    TEST_TIMEOUT_MS,
  );
});
