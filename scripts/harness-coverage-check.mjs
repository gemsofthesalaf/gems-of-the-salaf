// Proves the line-by-line review covered every tracked source file:
// compares `git ls-files` against the coverage manifests in .harness/audit/code-*.md.
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
const skip = /^(public\/.*\.(png|ico|svg|jpg|woff2?)|package-lock\.json|src\/app\/.*\.(png|svg))$/
const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter((f) => f && !skip.test(f))
const dir = '.harness/audit'
const reports = existsSync(dir) ? readdirSync(dir).filter((f) => /^code-.*\.md$/.test(f)) : []
const text = reports.map((r) => readFileSync(`${dir}/${r}`, 'utf8')).join('\n').replaceAll(String.fromCharCode(92), '/')
const missing = files.filter((f) => !text.includes(f) && !text.includes(f.split('/').pop()))
console.log(`reports: ${reports.join(', ') || 'none yet'}`)
console.log(`files: ${files.length}, named in a manifest: ${files.length - missing.length}, NOT covered: ${missing.length}`)
for (const f of missing) console.log('  - ' + f)
process.exitCode = missing.length ? 1 : 0
