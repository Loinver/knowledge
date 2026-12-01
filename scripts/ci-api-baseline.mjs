import { appendFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Exact event commits only; never silently compare HEAD with itself. */
export function selectBaseline(eventName, event) {
  const base = eventName === 'pull_request' ? event.pull_request?.base?.sha : event.before
  if (
    !['pull_request', 'push'].includes(eventName) ||
    typeof base !== 'string' ||
    !/^[a-f0-9]{40}$/.test(base) ||
    /^0+$/.test(base)
  )
    throw new Error('No valid event baseline; configure/review a baseline before proceeding')
  return base
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const base = selectBaseline(process.env.GITHUB_EVENT_NAME, event)
  await appendFile(process.env.GITHUB_OUTPUT, `base=${base}\n`)
}
