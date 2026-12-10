// The video desk of the shop: a customer uploads the recording of a test ride, hundreds of
// megabytes large; the routes differ in where the file is kept while the request runs, and one
// takes it in chunks that can be resumed (tus).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './videos/videos.controller.ts';
import './videos/chunked-videos.controller.ts';
import './probe/probe.controller.ts';
// Once it is imported, the form reader of `@leyyo/server` checks the first bytes of every file of
// an `@Upload({ types })` field against its declared type; without it only the declared type.
import '@leyyo/file-probe';
import { BUCKET_FS_CONFIG, BucketFs } from '@leyyo/bucket-fs';
import { lifecycle } from '@leyyo/core';
import { ChunkedUploader } from '@leyyo/file-chunked';
import { fileChunkStore } from './videos/file-chunk-store.ts';

// The videos uploaded in chunks end in a bucket that is a folder (`BUCKET_FS_VIDEOS_*`). The sessions
// and the chunks on their way are in a store of the sample, a folder (`SHOP_CHUNK_DIR`): the store
// of a database (`@leyyo/file-chunked-records`) needs a database server, which this topic does not
// start, and the memory store of the tests refuses to open in production.
BucketFs.create('videos').configure(BUCKET_FS_CONFIG).attach();
ChunkedUploader.create().store(fileChunkStore()).target('videos').attach();

await lifecycle.start();
