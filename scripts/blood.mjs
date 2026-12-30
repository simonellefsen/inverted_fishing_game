// Build once with the pinned Blood toolchain. Normal Node and Render builds
// verify the checked-in browser module without downloading a compiler.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { format } from 'prettier'

const version = '0.0.26'
const generated = 'src/engine.generated.ts'
const sources = readdirSync('engine')
  .filter((file) => file.endsWith('.blood'))
  .sort()
const hash = createHash('sha256').update(version)
for (const file of sources) hash.update(file).update(readFileSync('engine/' + file))
const stamp = '// Blood ' + version + ' sources ' + hash.digest('hex')
if (process.argv.includes('--verify')) {
  if (!readFileSync(generated, 'utf8').startsWith(stamp + '\n')) {
    throw Error('Blood source changed. Run npm run blood and commit the rebuilt module.')
  }
  process.exit(0)
}

function blood(...args) {
  return execFileSync('blood', args, {
    cwd: 'engine',
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}
if (!blood('--version').startsWith('blood ' + version + ' ')) throw Error('Expected Blood ' + version)
for (const cmd of ['test', 'check', 'lint']) process.stdout.write(blood(cmd))
const path = resolve('output/blood')
mkdirSync(path, { recursive: true })
const modulePath = path + '/fishing.wasm'
const headerPath = path + '/fishing.h'
process.stdout.write(
  blood(
    'build',
    '--target',
    'wasm32-unknown-unknown',
    '--emit',
    'cdylib',
    '--emit-header',
    headerPath,
    '-o',
    modulePath,
  ),
)
const bytes = readFileSync(modulePath)
const mod = new WebAssembly.Module(bytes)
if (WebAssembly.Module.imports(mod).length) throw Error('Unexpected host dependencies')
const header = readFileSync(headerPath, 'utf8')

// Derive numeric tags and typed-array indices from the compiler's C ABI.
// Reject any unsupported type or padding rather than guessing its offset.
function tags(type) {
  const entries = [...header.matchAll(new RegExp('fishing_' + type + '_(\\w+) = (\\d+)', 'g'))]
  if (!entries.length) throw Error('Missing enum ' + type)
  return Object.fromEntries(entries.map(([, name, n]) => [name, Number(n)]))
}
const stageNames = Object.keys(tags('Stage')).map((s) => s.toLowerCase())
function layout(typeName) {
  const size = Number(header.match(new RegExp('sizeof\\(fishing_' + typeName + '\\) == (\\d+)'))[1])
  const floats = {},
    words = {}
  let offset = 0
  const fields = header.match(new RegExp('typedef struct fishing_' + typeName + ' \\{([^}]+)\\}'))[1]
  for (const field of fields.split(';').filter((s) => s.trim())) {
    const [type, name] = field.trim().split(/\s+/)
    const width = type === 'double' ? 8 : 4
    if (
      ![
        'double',
        'uint32_t',
        'fishing_Stage',
        'fishing_Loss',
        'fishing_Ending',
        'fishing_Save',
      ].includes(type) ||
      offset % width
    )
      throw Error('Unsupported layout ' + field)
    const slots = width === 8 ? floats : words
    slots[name] = offset / width
    offset += width
  }
  if (size !== Math.ceil(offset / 8) * 8) throw Error(typeName + ' size mismatch')
  return { size, floats, words }
}
const round = layout('Round')
const entry = layout('Entry')
// Read timing and capacity values directly from the compiled release. The
// renderer and sound cues then share the simulation's exact constants.
function readRules() {
  const { size, floats, words } = layout('Rules')
  const wasm = new WebAssembly.Instance(mod).exports
  wasm.__wasm_call_ctors()
  const ptr = wasm.blood_alloc(size, 16) >>> 0
  if (!ptr) throw Error('Could not read rules')
  wasm.rules(ptr)
  const rules = {}
  for (const [fields, View] of [
    [floats, Float64Array],
    [words, Uint32Array],
  ]) {
    const view = new View(wasm.memory.buffer, ptr, size / View.BYTES_PER_ELEMENT)
    for (const [field, index] of Object.entries(fields))
      rules[field.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())] = view[index]
  }
  return rules
}
const constant = (name, data) => 'export const ' + name + ' = ' + JSON.stringify(data) + ' as const'
// Each pose has a dedicated reusable output block. Generate named readers
// from the ABI so the renderer never has to maintain numeric offsets.
function motionBindings() {
  const init = [],
    methods = []
  for (const [, name, type, args] of header.matchAll(
    /extern void (\w+)\(fishing_(\w+Pose) \*out, ([^)]*)\);/g,
  )) {
    const { size, floats, words } = layout(type)
    if (Object.keys(words).length) throw Error('Non-floating pose ' + type)
    const params = args.split(', ').map((field) => {
      const match = field.match(/^(?:double|uint32_t|fishing_Stage) (\w+)$/)
      if (!match) throw Error('Unsupported motion input ' + field)
      return match[1]
    })
    const getters = Object.entries(floats)
      .map(([field, i]) => 'get ' + field + '(){return ' + name + 'Data[' + i + ']}')
      .join(',')
    init.push('const ' + name + 'Data=allocate(' + size + '), ' + name + 'Result={' + getters + '}')
    methods.push(
      name +
        '(' +
        params.map((p) => p + ':number').join(',') +
        '){wasm.' +
        name +
        '(' +
        name +
        'Data.byteOffset,' +
        params.join(',') +
        '); return ' +
        name +
        'Result}',
    )
  }
  return (
    'export function bindMotion(wasm:Record<string,(...args:number[])=>void>, allocate:(bytes:number)=>Float64Array){' +
    init.join(';') +
    ';return {' +
    methods.join(',') +
    '}}'
  )
}
const text = [
  stamp,
  '// Generated by npm run blood. Edit the sources in engine/ instead.',
  constant('actions', tags('Action')),
  constant('stages', stageNames),
  constant('losses', tags('Loss')),
  constant(
    'results',
    Object.keys(tags('Ending')).map((s) => s.toLowerCase()),
  ),
  constant('saves', tags('Save')),
  constant('rules', readRules()),
  constant('entry', entry),
  constant('roundSize', round.size),
  constant('F', round.floats),
  constant('U', round.words),
  motionBindings(),
  constant('bytecode', bytes.toString('base64')),
].join('\n')
writeFileSync(
  generated,
  await format(text, { parser: 'typescript', singleQuote: true, semi: false, printWidth: 105 }),
)
console.log('Embedded ' + bytes.length + ' bytes of WebAssembly in ' + generated)
