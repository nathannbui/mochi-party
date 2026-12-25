// Locks the game video with a family code and puts it on the website as v/beat.bin.
//   node dev/lock.mjs path/to/video.mp4                   makes a new code and shows it once
//   CODE=xxxx-xxxx-xxxx node dev/lock.mjs video.mp4       reuses the family's code
// Only the locked file belongs in this repository: never commit the video or the code.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { lock, tidyCode } from '../lock.mjs';

const src = process.argv[2];
if (!src) { console.error('Usage: node dev/lock.mjs video.mp4'); process.exit(1); }
const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // nothing that looks alike: no i, l, o, 0 or 1
const group = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
const code = process.env.CODE || [group(), group(), group()].join('-');
// anyone can download the locked file and try codes against it, so a short code is no protection
if (tidyCode(code).length < 12) { console.error('Use a code of at least 12 letters and numbers.'); process.exit(1); }
const out = new URL('../v/beat.bin', import.meta.url);
await mkdir(new URL('.', out), { recursive: true });
await writeFile(out, await lock(await readFile(src), code));
console.log(`Locked into v/beat.bin\nCode: ${code}`);
