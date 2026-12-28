'use strict';
// Writes the application of this topic at a given size, for both sides: N feature areas of the
// Velo shop, each a resource with five routes (list, one, create, change, remove), written the way
// the resource generator of each framework lays a resource out (`leyyo generate resource`,
// `nest generate resource`), with the handlers filled in.
//
//   node workspaces/build-cost/commands/generate.cjs --sample
//       rewrites src/areas of leyyo/ and nest/ (the two areas kept in the repository)
//   node workspaces/build-cost/commands/generate.cjs --out .run-200 --areas 200
//       writes <topic>/.run-200/leyyo and <topic>/.run-200/nest, complete applications that
//       resolve their packages from the node_modules of the repository
//
// The same module is used by measure.cjs and by the suite (`require('./generate.cjs')`).
const fs = require('node:fs');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const SAMPLE_AREAS = 2;
const NOUNS = [
  'Bike',
  'Rental',
  'Rider',
  'Helmet',
  'Lock',
  'Route',
  'Repair',
  'Part',
  'Depot',
  'Coupon',
  'Invoice',
  'Review',
  'Tour',
  'Saddle',
  'Station',
  'Supplier',
  'Order',
  'Payment',
  'Ticket',
  'Trailer',
];

/** The names of area `index` (0-based): Bike, Rental, ..., Trailer, Bike2, Rental2, ... */
function areaOf(index) {
  const round = Math.floor(index / NOUNS.length) + 1;
  const name = `${NOUNS[index % NOUNS.length]}${round === 1 ? '' : String(round)}`;
  const lower = name.toLowerCase();
  return { name, lower, plural: `${lower}s`, Plural: `${name}s`, price: 1000 + index };
}

function areasOf(count) {
  return Array.from({ length: count }, (_, index) => areaOf(index));
}

/** `key: [a, b],` on one line when it fits in 100 columns, else an item per line, as Prettier. */
function list(indent, key, items) {
  const one = `${indent}${key}: [${items.join(', ')}],`;
  if (one.length <= 100) {
    return one;
  }
  return [`${indent}${key}: [`, ...items.map((i) => `${indent}  ${i},`), `${indent}],`].join('\n');
}

// ---------------------------------------------------------------------------------------------
// Leyyo: the contract (`<name>.api.ts` and its DTOs), the controller that serves it, the service.

function leyyoArea(a) {
  const { name, lower, plural } = a;
  const dir = `src/areas/${lower}`;
  const files = {};
  files[`${dir}/${lower}.dto.ts`] = `import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';

/** A ${lower} of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class ${name}Dto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
`;
  files[`${dir}/new-${lower}.dto.ts`] = `import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';

/** The fields of a new ${lower}. */
@Fqn(FQN)
export class New${name}Dto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
`;
  files[`${dir}/${lower}-id.dto.ts`] = `import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';

/** The id of a ${lower} in the path. */
@Fqn(FQN)
export class ${name}IdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  ${lower}Id!: string;
}
`;
  files[`${dir}/${lower}-patch.dto.ts`] = `import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';
import { New${name}Dto } from './new-${lower}.dto.ts';

/** The changed fields of a ${lower} and its id. */
@Fqn(FQN)
export class ${name}PatchDto extends PartialType(New${name}Dto) {
  @Path()
  @Field('leyyo.core.PlainText')
  ${lower}Id!: string;
}
`;
  files[`${dir}/${lower}-query.ts`] = `import { Fqn } from '@leyyo/core';
import { PageQuery } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';

/** The search of the ${plural}: paging. */
@Fqn(FQN)
export class ${name}Query extends PageQuery {}
`;
  files[`${dir}/${lower}.api.ts`] = `import { Fqn, Input, NotFoundError, Output } from '@leyyo/core';
import { contract, Delete, Get, HttpApi, HttpList, Patch, Post, Throws } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';
import { ${name}IdDto } from './${lower}-id.dto.ts';
import { ${name}PatchDto } from './${lower}-patch.dto.ts';
import { ${name}Query } from './${lower}-query.ts';
import { ${name}Dto } from './${lower}.dto.ts';
import { New${name}Dto } from './new-${lower}.dto.ts';

/** The HTTP API of the ${plural}: \`/${plural}\`. */
@HttpApi('/${plural}')
@Fqn(FQN)
export class ${name}Api {
  /** The ${plural}, a page of them. */
  @Get()
  @Input(${name}Query)
  @Output(HttpList.type(${name}Dto))
  list(input: ${name}Query): Promise<HttpList<${name}Dto>> {
    return contract(input);
  }

  /** One ${lower}. */
  @Get('/:${lower}Id')
  @Input(${name}IdDto)
  @Output(${name}Dto)
  @Throws(NotFoundError)
  one(input: ${name}IdDto): Promise<${name}Dto> {
    return contract(input);
  }

  /** Adds a ${lower}. */
  @Post()
  @Input(New${name}Dto)
  @Output(${name}Dto)
  create(input: New${name}Dto): Promise<${name}Dto> {
    return contract(input);
  }

  /** Changes the given fields of a ${lower}. */
  @Patch('/:${lower}Id')
  @Input(${name}PatchDto)
  @Output(${name}Dto)
  @Throws(NotFoundError)
  update(input: ${name}PatchDto): Promise<${name}Dto> {
    return contract(input);
  }

  /** Removes a ${lower}. */
  @Delete('/:${lower}Id')
  @Input(${name}IdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ${name}IdDto): Promise<void> {
    return contract(input);
  }
}
`;
  files[`${dir}/${lower}.record.ts`] = `/** A ${lower} as the shop keeps it. */
export interface ${name}Record {
  readonly id: string;
  readonly name: string;
  readonly price: number;
}
`;
  files[`${dir}/${lower}.service.ts`] = `import { Injectable, NotFoundError } from '@leyyo/core';
import type { ${name}PatchDto } from './${lower}-patch.dto.ts';
import type { ${name}Record } from './${lower}.record.ts';
import type { New${name}Dto } from './new-${lower}.dto.ts';

/** What the shop does with its ${plural}, kept in memory. */
@Injectable()
export class ${name}Service {
  private readonly _rows = new Map<string, ${name}Record>([
    ['${lower}-1', { id: '${lower}-1', name: '${name} One', price: ${a.price} }],
  ]);
  private _lastId = 1;

  /** Every ${lower}. */
  list(): ${name}Record[] {
    return [...this._rows.values()];
  }

  /** One ${lower}; a 404 for an id the shop has not. */
  one(id: string): ${name}Record {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: '${lower}', id });
    }
    return row;
  }

  /** Adds a ${lower} under the next id. */
  create(input: New${name}Dto): ${name}Record {
    this._lastId += 1;
    const id = \`${lower}-\${String(this._lastId)}\`;
    return this._save({ id, name: input.name, price: input.price });
  }

  /** Changes the given fields of a ${lower}. */
  update(input: ${name}PatchDto): ${name}Record {
    const { ${lower}Id, ...changes } = input;
    return this._save({ ...this.one(${lower}Id), ...changes });
  }

  /** Removes a ${lower}. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: '${lower}', id });
    }
  }

  private _save(row: ${name}Record): ${name}Record {
    this._rows.set(row.id, row);
    return row;
  }
}
`;
  files[`${dir}/${lower}.controller.ts`] = `import { Fqn, Inject } from '@leyyo/core';
import { HttpList } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../leyyo/namespace.ts';
import type { ${name}IdDto } from './${lower}-id.dto.ts';
import type { ${name}PatchDto } from './${lower}-patch.dto.ts';
import type { ${name}Query } from './${lower}-query.ts';
import { ${name}Api } from './${lower}.api.ts';
import type { ${name}Record } from './${lower}.record.ts';
import { ${name}Service } from './${lower}.service.ts';
import type { New${name}Dto } from './new-${lower}.dto.ts';

/** Serves \`${name}Api\`, open to everyone. */
@Controller()
@Public()
@Fqn(FQN)
export class ${name}Controller extends ${name}Api {
  @Inject(${name}Service)
  private accessor _${plural}!: ${name}Service;

  /** \`list\` of \`${name}Api\`. */
  override list(input: ${name}Query): Promise<HttpList<${name}Record>> {
    const rows = this._${plural}.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return Promise.resolve(
      HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length }),
    );
  }

  /** \`one\` of \`${name}Api\`. */
  override one(input: ${name}IdDto): Promise<${name}Record> {
    return Promise.resolve(this._${plural}.one(input.${lower}Id));
  }

  /** \`create\` of \`${name}Api\`. */
  override create(input: New${name}Dto): Promise<${name}Record> {
    return Promise.resolve(this._${plural}.create(input));
  }

  /** \`update\` of \`${name}Api\`. */
  override update(input: ${name}PatchDto): Promise<${name}Record> {
    return Promise.resolve(this._${plural}.update(input));
  }

  /** \`remove\` of \`${name}Api\`. */
  override remove(input: ${name}IdDto): Promise<void> {
    this._${plural}.remove(input.${lower}Id);
    return Promise.resolve();
  }
}
`;
  return files;
}

function leyyoFiles(count) {
  const areas = areasOf(count);
  const files = {};
  for (const a of areas) {
    Object.assign(files, leyyoArea(a));
  }
  files['src/areas.ts'] = [
    '// The feature areas of the application, one controller each; written by',
    '// commands/generate.cjs of the topic, never by hand.',
    ...areas.map((a) => `import './areas/${a.lower}/${a.lower}.controller.ts';`),
    '',
  ].join('\n');
  return files;
}

// ---------------------------------------------------------------------------------------------
// NestJS: the module, the controller, the service, two DTOs and the entity of
// `nest generate resource`, with class-validator on the DTO as the documentation sets it up.

function nestArea(a) {
  const { name, lower, plural, Plural } = a;
  const dir = `src/areas/${plural}`;
  const files = {};
  files[`${dir}/entities/${lower}.entity.ts`] = `/** A ${lower} of the shop, as the API answers it and the shop keeps it. */
export class ${name} {
  id: string;
  name: string;
  price: number;
}
`;
  files[`${dir}/dto/create-${lower}.dto.ts`] = `import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new ${lower}. */
export class Create${name}Dto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;
}
`;
  files[`${dir}/dto/update-${lower}.dto.ts`] = `import { PartialType } from '@nestjs/mapped-types';
import { Create${name}Dto } from './create-${lower}.dto.js';

/** The changed fields of a ${lower}. */
export class Update${name}Dto extends PartialType(Create${name}Dto) {}
`;
  files[`${dir}/${plural}.service.ts`] = `import { Injectable, NotFoundException } from '@nestjs/common';
import { Create${name}Dto } from './dto/create-${lower}.dto.js';
import { Update${name}Dto } from './dto/update-${lower}.dto.js';
import { ${name} } from './entities/${lower}.entity.js';

/** What the shop does with its ${plural}, kept in memory. */
@Injectable()
export class ${Plural}Service {
  private readonly rows = new Map<string, ${name}>();
  private lastId = 0;

  constructor() {
    this.insert('${name} One', ${a.price});
  }

  /** Adds a ${lower} under the next id. */
  create(create${name}Dto: Create${name}Dto): ${name} {
    return this.insert(create${name}Dto.name, create${name}Dto.price);
  }

  /** Every ${lower}. */
  findAll(): ${name}[] {
    return [...this.rows.values()];
  }

  /** One ${lower}; a 404 for an id the shop has not. */
  findOne(id: string): ${name} {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(\`${name} \${id} not found\`);
    }
    return row;
  }

  /** Changes the given fields of a ${lower}. */
  update(id: string, update${name}Dto: Update${name}Dto): ${name} {
    return Object.assign(this.findOne(id), update${name}Dto);
  }

  /** Removes a ${lower}. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(\`${name} \${id} not found\`);
    }
  }

  private insert(name: string, price: number): ${name} {
    this.lastId += 1;
    const row = new ${name}();
    row.id = \`${lower}-\${String(this.lastId)}\`;
    row.name = name;
    row.price = price;
    this.rows.set(row.id, row);
    return row;
  }
}
`;
  files[`${dir}/${plural}.controller.ts`] = `import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ${Plural}Service } from './${plural}.service.js';
import { Create${name}Dto } from './dto/create-${lower}.dto.js';
import { Update${name}Dto } from './dto/update-${lower}.dto.js';
import { ${name} } from './entities/${lower}.entity.js';

/** The HTTP API of the ${plural}: \`/${plural}\`. */
@Controller('${plural}')
export class ${Plural}Controller {
  constructor(private readonly ${plural}Service: ${Plural}Service) {}

  /** Adds a ${lower}. */
  @Post()
  create(@Body() create${name}Dto: Create${name}Dto): ${name} {
    return this.${plural}Service.create(create${name}Dto);
  }

  /** Every ${lower}. */
  @Get()
  findAll(): ${name}[] {
    return this.${plural}Service.findAll();
  }

  /** One ${lower}. */
  @Get(':id')
  findOne(@Param('id') id: string): ${name} {
    return this.${plural}Service.findOne(id);
  }

  /** Changes the given fields of a ${lower}. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() update${name}Dto: Update${name}Dto): ${name} {
    return this.${plural}Service.update(id, update${name}Dto);
  }

  /** Removes a ${lower}. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.${plural}Service.remove(id);
  }
}
`;
  files[`${dir}/${plural}.module.ts`] = `import { Module } from '@nestjs/common';
import { ${Plural}Controller } from './${plural}.controller.js';
import { ${Plural}Service } from './${plural}.service.js';

/** The ${plural} of the shop. */
@Module({
  controllers: [${Plural}Controller],
  providers: [${Plural}Service],
})
export class ${Plural}Module {}
`;
  return files;
}

function nestFiles(count) {
  const areas = areasOf(count);
  const files = {};
  for (const a of areas) {
    Object.assign(files, nestArea(a));
  }
  files['src/app.module.ts'] = [
    "import { Module } from '@nestjs/common';",
    ...areas.map(
      (a) => `import { ${a.Plural}Module } from './areas/${a.plural}/${a.plural}.module.js';`,
    ),
    "import { PingController } from './ping.controller.js';",
    '',
    '/**',
    ' * The application: one module per feature area; written by commands/generate.cjs of the topic,',
    ' * never by hand.',
    ' */',
    '@Module({',
    list(
      '  ',
      'imports',
      areas.map((a) => `${a.Plural}Module`),
    ),
    '  controllers: [PingController],',
    '})',
    'export class AppModule {}',
    '',
  ].join('\n');
  return files;
}

// ---------------------------------------------------------------------------------------------

/** The files the generator owns in an application: `src/areas/**` and the file that lists them. */
function generated(side, count) {
  return side === 'leyyo' ? leyyoFiles(count) : nestFiles(count);
}

function write(folder, files) {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(folder, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
}

/** The hand-written part of an application: everything in `src` but what the generator owns. */
function copyFixed(side, target) {
  const source = path.join(TOPIC, side);
  const owned = side === 'leyyo' ? 'areas.ts' : 'app.module.ts';
  fs.cpSync(path.join(source, 'src'), path.join(target, 'src'), {
    recursive: true,
    filter: (file) => {
      const relative = path.relative(path.join(source, 'src'), file);
      return relative !== 'areas' && relative !== owned;
    },
  });
  // The type records of `leyyo extract` are those of the two kept areas: not copied, the first
  // `leyyo extract` of the copy writes its own.
  fs.rmSync(path.join(target, 'src/assets/leyyo'), { recursive: true, force: true });
  for (const file of ['package.json', 'nest-cli.json', 'tsconfig.build.json']) {
    if (fs.existsSync(path.join(source, file))) {
      fs.cpSync(path.join(source, file), path.join(target, file));
    }
  }
  // Packages npm could not hoist to the root (`@swc/cli` of the NestJS side) stay reachable.
  if (fs.existsSync(path.join(source, 'node_modules'))) {
    fs.symlinkSync(path.join(source, 'node_modules'), path.join(target, 'node_modules'), 'dir');
  }
  // tsconfig.json extends the base of the repository by a relative path.
  const tsconfig = fs.readFileSync(path.join(source, 'tsconfig.json'), 'utf8');
  const base = path
    .relative(target, path.resolve(TOPIC, '../../tsconfig.base.json'))
    .split(path.sep)
    .join('/');
  fs.writeFileSync(
    path.join(target, 'tsconfig.json'),
    tsconfig.replace('../../../tsconfig.base.json', base),
  );
}

/**
 * Writes both applications with `count` areas into `<out>/leyyo` and `<out>/nest`; `out` must be
 * a `.run-*` folder of the topic, which is removed first.
 */
function generate(out, count) {
  const root = path.resolve(TOPIC, out);
  if (path.dirname(root) !== TOPIC || !path.basename(root).startsWith('.run-')) {
    throw new RangeError(`--out must be a .run-* folder of the topic, got ${out}`);
  }
  fs.rmSync(root, { recursive: true, force: true });
  for (const side of ['leyyo', 'nest']) {
    const target = path.join(root, side);
    fs.mkdirSync(target, { recursive: true });
    copyFixed(side, target);
    write(target, generated(side, count));
  }
  return root;
}

/** Code lines of a text: no blank lines, no comment lines. */
function codeLines(text) {
  let inBlock = false;
  let count = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (inBlock) {
      if (line.includes('*/')) {
        inBlock = false;
      }
      continue;
    }
    if (line === '' || line.startsWith('//')) {
      continue;
    }
    if (line.startsWith('/*')) {
      inBlock = !line.includes('*/');
      continue;
    }
    count += 1;
  }
  return count;
}

/** Files and code lines of the `.ts` files under a folder, those of `src/leyyo/gen/` apart. */
function countSource(folder) {
  let files = 0;
  let lines = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'assets' && entry.name !== 'gen') {
          walk(file);
        }
      } else if (entry.name.endsWith('.ts')) {
        files += 1;
        lines += codeLines(fs.readFileSync(file, 'utf8'));
      }
    }
  };
  walk(folder);
  return { files, lines };
}

module.exports = { TOPIC, SAMPLE_AREAS, areasOf, generated, generate, codeLines, countSource };

if (require.main === module) {
  const args = process.argv.slice(2);
  const value = (name) => {
    const at = args.indexOf(name);
    return at === -1 ? undefined : args[at + 1];
  };
  if (args.includes('--sample')) {
    for (const side of ['leyyo', 'nest']) {
      fs.rmSync(path.join(TOPIC, side, 'src/areas'), { recursive: true, force: true });
      write(path.join(TOPIC, side), generated(side, SAMPLE_AREAS));
    }
    console.log(`wrote ${String(SAMPLE_AREAS)} areas into leyyo/src and nest/src`);
  } else {
    const out = value('--out');
    const count = Number(value('--areas'));
    if (out === undefined || !Number.isInteger(count) || count < 1) {
      console.error('usage: generate.cjs --sample | --out .run-<name> --areas <n>');
      process.exit(2);
    }
    const root = generate(out, count);
    for (const side of ['leyyo', 'nest']) {
      const { files, lines } = countSource(path.join(root, side, 'src'));
      console.log(`${side}: ${String(count)} areas, ${String(files)} files, ${String(lines)} lines`);
    }
  }
}
