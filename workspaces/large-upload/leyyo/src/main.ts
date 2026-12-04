// The video desk of the shop: a customer uploads the recording of a test ride, hundreds of
// megabytes large; the routes differ in where the file is kept while the request runs, and one
// takes it in chunks that can be resumed (tus).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './videos/videos.controller.ts';
import './videos/chunked-videos.controller.ts';
import './probe/probe.controller.ts';
import { BUCKET_FS_CONFIG, BucketFs } from '@leyyo/bucket-fs';
import { lifecycle } from '@leyyo/core';
import { ChunkedUploader } from '@leyyo/file-chunked';
import { memoryChunkStore } from '@leyyo/file-chunked/testing';

// The videos uploaded in chunks end in a bucket that is a folder (`BUCKET_FS_VIDEOS_*`). The sessions
// and the chunks on their way are in the memory store of the tests: the store of a database
// (`@leyyo/file-chunked-records`) needs a database server, which this topic does not start.
BucketFs.create('videos').configure(BUCKET_FS_CONFIG).attach();
ChunkedUploader.create().store(memoryChunkStore()).target('videos').attach();

await lifecycle.start();
