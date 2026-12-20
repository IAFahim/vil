import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {hallMasonryBytes} from '../src/haat-hall-masonry.mjs';
const atlas=new URL('../assets/canal-market/surfaces/east-aisle-wear.rgba.gz',import.meta.url);
await writeFile(atlas,gzipSync(hallMasonryBytes(),{level:9}));
