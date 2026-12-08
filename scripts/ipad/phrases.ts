// Prints the visitor's fixed English strings (src/ipad/art/phrases.ts) as JSON, for scripts/ipad/words.py.
import { latinPhrases } from '../../src/ipad/art/phrases.ts'

process.stdout.write(JSON.stringify(latinPhrases()))
