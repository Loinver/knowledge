// Node's event stream supplies a source path; a TAP title alone does not.
export default async function* report(events) {
  for await (const { type, data } of events) {
    if (!['test:pass', 'test:fail'].includes(type)) continue
    yield JSON.stringify({
      type,
      name: data.name,
      file: data.file,
      line: data.line,
      skip: Boolean(data.skip || data.todo),
    }) + '\n'
  }
}
