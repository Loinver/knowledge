import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const sourceRoot = fileURLToPath(new URL('../web/src/', import.meta.url))
const viewsRoot = resolve(sourceRoot, 'views')

function area(filename) {
  const parts = relative(viewsRoot, filename).split(sep)
  return parts[0] && parts[0] !== '..' ? parts[0] : null
}

export default {
  rules: {
    'no-cross-area-imports': {
      meta: {
        type: 'problem',
        schema: [],
        messages: { crossArea: 'Views must not import another business area ({{from}} → {{to}}).' },
      },
      create(context) {
        const filename = context.filename
        const from = area(filename)
        if (!from) return {}
        function check(node) {
          const value = node.source?.value
          if (typeof value !== 'string') return
          const target = value.startsWith('@/')
            ? resolve(sourceRoot, value.slice(2))
            : value.startsWith('.')
              ? resolve(dirname(filename), value)
              : null
          const to = target && area(target)
          if (to && to !== from) {
            context.report({ node: node.source, messageId: 'crossArea', data: { from, to } })
          }
        }
        return {
          ImportDeclaration: check,
          ExportNamedDeclaration: check,
          ExportAllDeclaration: check,
          ImportExpression: check,
        }
      },
    },
  },
}
