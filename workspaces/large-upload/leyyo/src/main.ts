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
import { ChunkedFiles } from '@leyyo/file-chunked-files';

// The videos uploaded in chunks end in a bucket that is a folder (`BUCKET_FS_VIDEOS_*`). The sessions
// and the chunks on their way are in the store of the framework on a folder
// (`<FILE_CHUNKED_FILES_FOLDER>/main`), attached under the name `main`, which the uploader takes
// when it names none. The store of a database (`@leyyo/file-chunked-records`) needs a database
// server, which this topic does not start, and the memory store refuses to open in production
// without a reason.
BucketFs.create('videos').configure(BUCKET_FS_CONFIG).attach();
ChunkedFiles.create().configure({}).attach();
ChunkedUploader.create().target('videos').attach();

await lifecycle.start();
