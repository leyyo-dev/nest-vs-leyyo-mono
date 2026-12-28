// Four mistakes with the decorators of the team, each in a process of its own on both sides.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { apps } from './apps.ts';
import { BACK_OFFICE, listsOf, LOOKUPS, sorted } from './lookups.ts';
import { loggedErrorOf, runOf, TEST_TIMEOUT_MS, toolOf } from './runs.ts';

const requests = LOOKUPS;
const UNBUILT = (name: string): string => `unbuilt/${name}/assets/unbuilt/${name}/main`;

/**
 * Puts the records of leyyo extract next to what tsc emitted for an unbuilt Leyyo scenario: a Leyyo
 * application reads them from the `assets` folder beside its entry and, in production, refuses to
 * start without them (`leyyo.core.di.records.missing`, since @leyyo/core 2.0.29x).
 */
const withRecords = (name: string): void => {
  const dist = join(apps.folderOf('leyyo'), 'dist');
  cpSync(join(dist, 'assets'), join(dist, `${UNBUILT(name)}/../assets`), { recursive: true });
};

describe('mistakes with the decorators of the team', () => {
  test(
    '[nvl-t170] mistake 1, @Report on a class: NestJS compiles, starts and the lookup never lists it; Leyyo does not compile (TS1238, since its definition is typed by its targets as `leyyo generate decorator` writes it, @leyyo/cli 2.0.183), and what tsc emits anyway stops the import with leyyo.core.decorator.invalid-target',
    async () => {
      // The sources of both applications hold every built mistake of this file.
      const [nestCompile, leyyoCompile] = await Promise.all([
        toolOf('nest', 'tsc', ['--noEmit']),
        toolOf('leyyo', 'tsc', ['--noEmit']),
      ]);
      assert.deepEqual(nestCompile, { code: 0, output: '' });
      assert.deepEqual(leyyoCompile, { code: 0, output: '' });
      // Leyyo's mistake is out of its sources (src/assets/unbuilt): its own tsconfig refuses it.
      const leyyoMistake = await toolOf('leyyo', 'tsc', [
        '-p',
        'src/assets/unbuilt/on-class',
        '--noEmit',
      ]);
      assert.notEqual(leyyoMistake.code, 0);
      assert.equal(leyyoMistake.output.match(/error TS/g)?.length, 1);
      assert.match(
        leyyoMistake.output,
        /shipping\.service\.ts\(6,2\): error TS1238: Unable to resolve signature of class decorator when called as an expression\./,
      );

      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'on-class.main', { requests }),
        runOf('leyyo', 'assets/unbuilt/on-class/main'),
      ]);
      assert.equal(nest.isListening, true);
      assert.match(nest.output, /Nest application successfully started/);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
      assert.deepEqual(listsOf(nest).backOffice, BACK_OFFICE);

      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /DeveloperError: @velo\.shop\.Report cannot be used on a class \(ShippingService\); allowed: method/,
      );
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.decorator\.invalid-target'/);
      assert.match(
        leyyo.output,
        /fix: 'Move @velo\.shop\.Report to a method, or use a decorator meant for a class\.'/,
      );
      assert.match(
        leyyo.output,
        /where: 'src\/assets\/unbuilt\/on-class\/shipping\.service\.ts:7'/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  // One more type on each side: the function of the decorator says it returns a method decorator.
  test(
    '[nvl-t171] mistake 1 with the decorator typed as a method decorator: neither side compiles (TS1238)',
    async () => {
      const [nest, leyyo] = await Promise.all([
        toolOf('nest', 'tsc', ['-p', 'src/assets/unbuilt/typed-target', '--noEmit']),
        toolOf('leyyo', 'tsc', ['-p', 'src/assets/unbuilt/typed-target', '--noEmit']),
      ]);
      // Not 0: tsc found errors (1 on TypeScript 7, 2 on TypeScript 6) and, with --noEmit, wrote nothing.
      assert.notEqual(nest.code, 0);
      // `@TypedReport` and `@TypedAdminOnly` above the class, a TS1238 and a TS1270 each; the same
      // two above the method compile.
      assert.equal(nest.output.match(/error TS/g)?.length, 4);
      assert.match(
        nest.output,
        /shipping\.service\.ts\(6,1\): error TS1238: Unable to resolve signature of class decorator when called as an expression\.\n {2}The runtime will invoke the decorator with 1 arguments, but the decorator expects 3\./,
      );
      assert.match(nest.output, /shipping\.service\.ts\(7,1\): error TS1238/);

      assert.notEqual(leyyo.code, 0);
      assert.equal(leyyo.output.match(/error TS/g)?.length, 1);
      assert.match(
        leyyo.output,
        /shipping\.service\.ts\(6,2\): error TS1238: Unable to resolve signature of class decorator when called as an expression\.\n {2}Argument of type 'typeof ShippingService' is not assignable to parameter of type '\(\.\.\.args: never\[\]\) => unknown'\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t172] mistake 2, @Report and @Export on one method: NestJS never says so and lists the method as both; Leyyo fails the start with leyyo.core.decorator.conflict, which names the class and the method (since @leyyo/core 2.0.302; the import failed on it before, naming the method only)',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'conflict.main', { requests }),
        runOf('leyyo', 'conflict.main'),
      ]);
      assert.equal(nest.isListening, true);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
      assert.deepEqual(
        listsOf(nest).backOffice,
        sorted([
          ...BACK_OFFICE,
          {
            className: 'InvoicesService',
            member: 'monthlyInvoices',
            decorator: 'Report',
            kind: 'monthly',
          },
          {
            className: 'InvoicesService',
            member: 'monthlyInvoices',
            decorator: 'Export',
            format: 'csv',
          },
        ]),
      );

      assert.equal(leyyo.code, 1);
      // Since `@leyyo/core` 2.0.302 the conflict waits for the start's checks (nvl-1016); the
      // check of the class at its link names it, where the import named the method alone.
      const failed = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(failed?.code, 'leyyo.core.decorator.conflict');
      assert.equal(
        failed.message,
        '@velo.shop.Export and @velo.shop.Report cannot be used together: InvoicesService.monthlyInvoices',
      );
      assert.equal(
        failed.params['fix'],
        'Remove @velo.shop.Export or @velo.shop.Report from InvoicesService.monthlyInvoices; an inherited one is cleared with @ClearProto.',
      );
      // `where` is the line of the class (`export class InvoicesService`).
      assert.equal(failed.where, 'src/conflict/invoices.service.ts:7');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t173] mistake 2 on NestJS with the checks written by hand: the import stops with the message of the team; used as meant, the lookup lists the methods',
    async () => {
      const [mistaken, meant] = await Promise.all([
        runOf('nest', 'conflict.checked.main'),
        runOf('nest', 'checked.main', { requests }),
      ]);
      assert.equal(mistaken.code, 1);
      assert.match(
        mistaken.output,
        /Error: @Report and @Export cannot be used together: InvoicesService\.monthlyInvoices/,
      );
      assert.match(mistaken.output, /dist\/conflict-checked\/invoices\.service\.js/);
      assert.doesNotMatch(mistaken.output, /\[Nest\]/);

      assert.deepEqual(
        listsOf(meant).backOffice,
        sorted([
          ...BACK_OFFICE,
          {
            className: 'InvoicesService',
            member: 'monthlyInvoices',
            decorator: 'Report',
            kind: 'monthly',
          },
          {
            className: 'InvoicesService',
            member: 'invoicesFile',
            decorator: 'Export',
            format: 'csv',
          },
        ]),
      );
    },
    TEST_TIMEOUT_MS,
  );

  // `InvoicePrinter` has no class decorator and is in no module; only its method is decorated.
  test(
    '[nvl-t174] mistake 2 on a class with no class decorator: both refuse to run: NestJS stops the import with the check written by hand, Leyyo fails the start with leyyo.core.decorator.conflict (at the import up to @leyyo/core 2.0.301), naming the class and the method (the method only before @leyyo/core 2.0.315)',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'conflict.checked.plain.main'),
        runOf('leyyo', 'conflict.plain.main'),
      ]);
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /Error: @Report and @Export cannot be used together: InvoicePrinter\.monthlyInvoices/,
      );

      assert.equal(leyyo.code, 1);
      const failed = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(failed?.code, 'leyyo.core.decorator.conflict');
      assert.equal(
        failed.message,
        '@velo.shop.Export and @velo.shop.Report cannot be used together: InvoicePrinter.monthlyInvoices',
      );
      // No class decorator links the class, so the error is the one held when the second
      // decorator was applied; since @leyyo/core 2.0.315 its class is read from the compiled
      // file at the static block that runs the decorators (nvl-1021).
      assert.equal(failed.where, 'src/conflict-plain/invoice-printer.ts:9');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t175] mistake 3, @Report twice on one method: NestJS never says so and keeps the upper one; Leyyo fails the start with leyyo.core.decorator.repeated, which names the class and the method (since @leyyo/core 2.0.303; the import before, naming the method only)',
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'twice.main', { requests }),
        runOf('leyyo', 'twice.main'),
      ]);
      assert.equal(nest.isListening, true);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
      // `@Report({ kind: 'daily' })` is written above `@Report({ kind: 'monthly' })`.
      assert.deepEqual(
        listsOf(nest).backOffice,
        sorted([
          ...BACK_OFFICE,
          {
            className: 'InvoicesService',
            member: 'monthlyInvoices',
            decorator: 'Report',
            kind: 'daily',
          },
        ]),
      );

      assert.equal(leyyo.code, 1);
      // Since `@leyyo/core` 2.0.303 a repeat waits for the start's checks as a conflict does
      // (nvl-1021), and the link of the class names it.
      const failed = loggedErrorOf(leyyo.output, 'application start failed');
      assert.equal(failed?.code, 'leyyo.core.decorator.repeated');
      assert.equal(
        failed.message,
        '@velo.shop.Report can be used only once on InvoicesService.monthlyInvoices',
      );
      assert.equal(
        failed.params['fix'],
        'Keep one @velo.shop.Report (or one of its aliases) on InvoicesService.monthlyInvoices and merge the options into it.',
      );
      // `where` is the line of the class (`export class InvoicesService`).
      assert.equal(failed.where, 'src/twice/invoices.service.ts:6');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t176] mistake 3 on NestJS with the checks written by hand: the import stops with the message of the team',
    async () => {
      const nest = await runOf('nest', 'twice.checked.main');
      assert.equal(nest.code, 1);
      assert.match(
        nest.output,
        /Error: @Report can be used only once on InvoicesService\.monthlyInvoices/,
      );
      assert.match(nest.output, /dist\/twice-checked\/invoices\.service\.js/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t177] mistake 4, a role given to @AdminOnly: neither side compiles (TS2554); run all the same, both ignore the role and keep admin',
    async () => {
      const [nestCompile, leyyoCompile] = await Promise.all([
        toolOf('nest', 'tsc', ['-p', 'src/assets/unbuilt/alias-argument']),
        toolOf('leyyo', 'tsc', ['-p', 'src/assets/unbuilt/alias-argument']),
      ]);
      const expected =
        /^src\/assets\/unbuilt\/alias-argument\/couriers\.service\.ts\(8,14\): error TS2554: Expected 0 arguments, but got 1\.\n$/;
      assert.equal(nestCompile.code, 2);
      assert.match(nestCompile.output, expected);
      assert.equal(leyyoCompile.code, 2);
      assert.match(leyyoCompile.output, expected);

      // tsc emits despite the error.
      withRecords('alias-argument');
      const [nest, leyyo] = await Promise.all([
        runOf('nest', UNBUILT('alias-argument'), { requests }),
        runOf('leyyo', UNBUILT('alias-argument'), { requests }),
      ]);
      const recall = { className: 'CouriersService', member: 'recallAll', roles: ['admin'] };
      assert.deepEqual(
        listsOf(nest).roles.find((u) => u.className === 'CouriersService'),
        { ...recall, decorator: 'Roles' },
      );
      assert.deepEqual(
        listsOf(leyyo).roles.find((u) => u.className === 'CouriersService'),
        { ...recall, decorator: 'velo.shop.AdminOnly' },
      );
      assert.doesNotMatch(nest.output, /ERROR|WARN|clerk/);
      assert.doesNotMatch(leyyo.output, /"level":"error"|developer warning|clerk/);
    },
    TEST_TIMEOUT_MS,
  );

  // `@Roles` takes a class or a method; `@AdminOnly` is meant for methods only. The alias of Leyyo
  // says so (`targets: ['method']`); `applyDecorators` of NestJS has no place to say it.
  test(
    '[nvl-t178] mistake 4, @AdminOnly on a class: NestJS compiles, never says so and lists the class with the role; Leyyo does not compile (TS1238), and what tsc emits stops the import with leyyo.core.decorator.invalid-target',
    async () => {
      // The alias is typed as a method decorator since @leyyo/core 2.0.290; tsc emits despite the error.
      const leyyoCompile = await toolOf('leyyo', 'tsc', ['-p', 'src/assets/unbuilt/alias-target']);
      assert.equal(leyyoCompile.code, 2);
      assert.match(
        leyyoCompile.output,
        /^src\/assets\/unbuilt\/alias-target\/couriers\.service\.ts\(6,2\): error TS1238: Unable to resolve signature of class decorator when called as an expression\./,
      );
      withRecords('alias-target');
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'alias-target.main', { requests }),
        runOf('leyyo', UNBUILT('alias-target')),
      ]);
      assert.equal(nest.isListening, true);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
      assert.deepEqual(
        listsOf(nest).roles.find((u) => u.className === 'CouriersService'),
        { className: 'CouriersService', decorator: 'Roles', roles: ['admin'] },
      );

      assert.equal(leyyo.code, 1);
      assert.match(
        leyyo.output,
        /DeveloperError: @velo\.shop\.AdminOnly cannot be used on a class \(CouriersService\); allowed: method/,
      );
      assert.match(leyyo.output, /'\$code': 'leyyo\.core\.decorator\.invalid-target'/);
    },
    TEST_TIMEOUT_MS,
  );
});
