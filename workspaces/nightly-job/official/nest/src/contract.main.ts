// Runs the store contract of `@nestjs/locks/testing` against the store of this application, with
// the concurrent cases, as the documentation of `LockStore` asks; prints one JSON line with the
// names of the cases that passed and failed, and exits.
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { LocksModule } from '@nestjs/locks';
import { lockStoreContract } from '@nestjs/locks/testing';
import { DatabaseModule } from './database.module.ts';
import { PostgresLockStore } from './postgres-lock.store.ts';

@Module({
  imports: [LocksModule.forRoot(), DatabaseModule],
  providers: [PostgresLockStore],
})
class ContractModule {}

const app = await NestFactory.createApplicationContext(ContractModule);
const store = app.get(PostgresLockStore);
const passed: string[] = [];
const failed: { name: string; error: string }[] = [];
for (const item of lockStoreContract(() => store, { concurrent: true })) {
  try {
    await item.run();
    passed.push(item.name);
  } catch (e) {
    failed.push({ name: item.name, error: e instanceof Error ? e.message : String(e) });
  }
}
await app.close();
process.stdout.write(`${JSON.stringify({ passed, failed })}\n`);
