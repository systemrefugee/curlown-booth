// Prints the 읽을거리 titles' lines (src/ipad/content/readingLook.ts) as JSON, for scripts/ipad/words.py.
import { choyangLines } from '../../src/ipad/content/readingLook.ts'

process.stdout.write(JSON.stringify(choyangLines()))
