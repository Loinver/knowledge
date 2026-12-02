import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Limited, offline OpenAPI 3.0/3.1 base/head check; independent of generated-type drift.
 * Requests may widen; responses may narrow. Covers operations, parameters, bodies,
 * properties/required, types/nullable, enum/const, arrays, additionalProperties and
 * safe numeric/length/item bounds. Local JSON Pointer refs and recursive schemas work.
 * Only a two-branch anyOf with one plain null branch is supported as a nullable union.
 * Other compositions, formats/patterns, ref assertion siblings, external refs and
 * unsupported keywords require manual review, even when unchanged. Unsafe numbers
 * also require review: JSON.parse cannot preserve arbitrary integer precision.
 * This checks structural contracts, not server behavior or full JSON Schema semantics.
 * CLI exits: 0 compatible within this scope, 1 breaking, 2 manual review, 3 invalid input.
 */
const METHODS = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'])
const TYPES = ['null', 'boolean', 'object', 'array', 'number', 'integer', 'string']
const ANNOTATIONS = new Set([
  'title',
  'description',
  'default',
  'example',
  'examples',
  'deprecated',
  'externalDocs',
])
const BOUNDS = {
  minimum: 'min',
  maximum: 'max',
  exclusiveMinimum: 'min',
  exclusiveMaximum: 'max',
  minLength: 'min',
  maxLength: 'max',
  minItems: 'min',
  maxItems: 'max',
  minProperties: 'min',
  maxProperties: 'max',
}
const SCHEMA_KEYS = new Set([
  ...ANNOTATIONS,
  ...Object.keys(BOUNDS),
  '$ref',
  'type',
  'nullable',
  'enum',
  'const',
  'properties',
  'required',
  'items',
  'additionalProperties',
  'readOnly',
  'writeOnly',
  'anyOf',
])
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const has = (object, key) => Object.hasOwn(object, key)
const extension = (key) => key.startsWith('x-')
const unsafe = (number) => !Number.isFinite(number) || Math.abs(number) > Number.MAX_SAFE_INTEGER
const stable = (value) =>
  JSON.stringify(value, (_key, item) =>
    isObject(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  )

function nullableBranch(schema) {
  if (!Array.isArray(schema.anyOf) || schema.anyOf.length !== 2) return null
  const nulls = schema.anyOf.filter(
    (branch) => isObject(branch) && branch.type === 'null' && Object.keys(branch).length === 1,
  )
  if (nulls.length !== 1) return null
  const branch = schema.anyOf.find((value) => value !== nulls[0])
  return isObject(branch) ? branch : null
}

/** Pure comparison: does not read files, fetch refs, mutate inputs or start a backend. */
export function compareOpenApi(base, head) {
  const result = {
    scope: 'limited-openapi-compatibility',
    status: 'compatible',
    breakingChanges: [],
    manualReview: [],
    errors: [],
    operations: { base: 0, head: 0, compared: 0 },
  }
  const findings = new Set()
  const add = (list, code, location, message) => {
    const key = `${list}:${code}:${location}:${message}`
    if (!findings.has(key)) {
      findings.add(key)
      result[list].push({ code, location, message })
    }
  }
  const error = (location, message) => add('errors', 'invalid-input', location, message)
  const manual = (code, location, message) => add('manualReview', code, location, message)
  const breaking = (code, location, message) => add('breakingChanges', code, location, message)
  const object = (value, location) => {
    if (isObject(value)) return true
    error(location, 'Expected an object')
    return false
  }
  const keys = (value, allowed, location) => {
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key) && !extension(key)) {
        manual('unsupported-keyword', `${location}/${key}`, 'Not covered by this limited checker')
      }
    }
  }
  const boolean = (value, key, location) => {
    if (has(value, key) && typeof value[key] !== 'boolean')
      error(`${location}/${key}`, 'Expected boolean')
  }
  const dereference = (input, doc, location) => {
    let value = input
    const seen = new Set()
    while (isObject(value) && has(value, '$ref')) {
      if (seen.has(value)) {
        manual('ref-cycle', location, 'Reference-only cycle cannot be resolved to a schema/object')
        return null
      }
      seen.add(value)
      for (const key of Object.keys(value)) {
        if (key !== '$ref' && !ANNOTATIONS.has(key)) {
          manual('ref-siblings', location, `Reference sibling ${key} is not evaluated`)
        }
      }
      const ref = value.$ref
      if (typeof ref !== 'string' || !ref) {
        error(location, '$ref must be a nonempty string')
        return null
      }
      if (!ref.startsWith('#/')) {
        manual(
          'external-or-anchor-ref',
          location,
          `Only local JSON Pointer refs are supported: ${ref}`,
        )
        return null
      }
      try {
        value = doc
        for (const part of decodeURIComponent(ref.slice(2)).split('/')) {
          if (/~(?:[^01]|$)/.test(part)) throw new Error('Invalid JSON Pointer escape')
          const key = part.replace(/~1/g, '/').replace(/~0/g, '~')
          if (!isObject(value) && !Array.isArray(value)) throw new Error('Unresolved reference')
          if (!has(value, key)) throw new Error('Unresolved reference')
          value = value[key]
        }
      } catch (cause) {
        error(location, `${cause.message}: ${ref}`)
        return null
      }
    }
    if (value === null && seen.size)
      error(location, 'Reference resolved to null instead of a schema/object')
    return value
  }

  function inventory(doc, side) {
    const operations = new Map()
    const scanned = new WeakSet()
    if (!object(doc, side)) return operations
    if (typeof doc.openapi !== 'string') error(`${side}/openapi`, 'Missing OpenAPI version')
    else if (!/^3\.[01]\.\d+$/.test(doc.openapi)) {
      manual('openapi-version', side, `Unsupported OpenAPI version ${doc.openapi}`)
    }
    keys(
      doc,
      ['openapi', 'info', 'paths', 'components', 'servers', 'security', 'tags', 'externalDocs'],
      side,
    )
    if (!object(doc.paths, `${side}/paths`)) return operations

    function scanSchema(input, location, depth = 0) {
      if (depth > 128) {
        manual('schema-depth', location, 'Schema depth limit reached')
        return
      }
      if (typeof input === 'boolean') return
      if (!object(input, location) || scanned.has(input)) return
      scanned.add(input)
      const schema = dereference(input, doc, location)
      if (schema === null) return
      if (schema !== input) {
        scanSchema(schema, location, depth + 1)
        return
      }
      for (const key of Object.keys(schema)) {
        if (!SCHEMA_KEYS.has(key)) {
          manual('unsupported-schema', `${location}/${key}`, 'Schema keyword is not evaluated')
        }
      }
      if (has(schema, 'type')) {
        const types = Array.isArray(schema.type) ? schema.type : [schema.type]
        if (
          !types.length ||
          new Set(types).size !== types.length ||
          types.some((type) => !TYPES.includes(type))
        ) {
          error(`${location}/type`, 'Expected a supported JSON Schema type or nonempty type array')
        }
      }
      for (const key of ['nullable', 'readOnly', 'writeOnly']) boolean(schema, key, location)
      if (schema.readOnly && schema.writeOnly)
        error(location, 'readOnly and writeOnly cannot both be true')
      if (has(schema, 'required')) {
        if (
          !Array.isArray(schema.required) ||
          schema.required.some((name) => typeof name !== 'string') ||
          new Set(schema.required).size !== schema.required.length
        ) {
          error(`${location}/required`, 'Expected an array of unique property names')
        }
      }
      if (has(schema, 'enum') && (!Array.isArray(schema.enum) || !schema.enum.length)) {
        error(`${location}/enum`, 'Expected a nonempty enum array')
      }
      if (has(schema, 'enum') && has(schema, 'const'))
        manual(
          'enum-const-intersection',
          location,
          'Combined enum and const constraints are not evaluated',
        )
      function checkNumbers(value, at) {
        if (typeof value === 'number' && unsafe(value)) {
          manual(
            'unsafe-number',
            at,
            'Number exceeds safe precision; original JSON may have rounded',
          )
        } else if (value && typeof value === 'object') {
          for (const [key, item] of Object.entries(value)) checkNumbers(item, `${at}/${key}`)
        }
      }
      for (const key of ['enum', 'const'])
        if (has(schema, key)) checkNumbers(schema[key], `${location}/${key}`)
      for (const key of Object.keys(BOUNDS)) {
        if (!has(schema, key)) continue
        const value = schema[key]
        if (typeof value === 'boolean' && key.startsWith('exclusive')) {
          manual(
            'boolean-exclusive-bound',
            `${location}/${key}`,
            'OpenAPI 3.0 boolean exclusivity is not evaluated',
          )
        } else if (typeof value !== 'number' || !Number.isFinite(value)) {
          error(`${location}/${key}`, 'Expected a finite numeric bound')
        } else if (unsafe(value)) {
          manual('unsafe-number', `${location}/${key}`, 'Numeric bound exceeds safe precision')
        } else if (
          /^(?:min|max)(?:Length|Items|Properties)$/.test(key) &&
          (!Number.isInteger(value) || value < 0)
        ) {
          error(`${location}/${key}`, 'Count/length bounds must be nonnegative integers')
        }
      }
      if (has(schema, 'properties') && object(schema.properties, `${location}/properties`)) {
        for (const [name, child] of Object.entries(schema.properties)) {
          scanSchema(child, `${location}/properties/${name}`, depth + 1)
        }
      }
      for (const key of ['items', 'additionalProperties']) {
        if (has(schema, key)) scanSchema(schema[key], `${location}/${key}`, depth + 1)
      }
      for (const key of ['anyOf', 'allOf', 'oneOf']) {
        if (!has(schema, key)) continue
        if (!Array.isArray(schema[key]) || !schema[key].length) {
          error(`${location}/${key}`, 'Expected a nonempty schema array')
          continue
        }
        if (key === 'anyOf' && !nullableBranch(schema)) {
          manual(
            'unsupported-composition',
            `${location}/${key}`,
            'Only a plain nullable anyOf is evaluated',
          )
        }
        if (
          key === 'anyOf' &&
          nullableBranch(schema) &&
          Object.keys(schema).some((name) => name !== 'anyOf' && !ANNOTATIONS.has(name))
        ) {
          manual(
            'nullable-union-siblings',
            location,
            'Nullable union assertion siblings are not evaluated',
          )
        }
        schema[key].forEach((child, index) =>
          scanSchema(child, `${location}/${key}/${index}`, depth + 1),
        )
      }
    }

    function content(input, location, required = false) {
      if (input === undefined && !required) return new Map()
      const values = new Map()
      if (!object(input, location)) return values
      if (required && !Object.keys(input).length)
        error(location, 'Content must contain a media type')
      for (const [mediaType, media] of Object.entries(input)) {
        const at = `${location}/${mediaType}`
        if (!object(media, at)) continue
        keys(media, ['schema', 'example', 'examples'], at)
        if (!has(media, 'schema')) manual('missing-schema', at, 'Media type has no declared schema')
        else scanSchema(media.schema, `${at}/schema`)
        values.set(mediaType, media.schema ?? true)
      }
      return values
    }

    function parameters(input, location) {
      const values = new Map()
      if (input === undefined) return values
      if (!Array.isArray(input)) {
        error(location, 'Parameters must be an array')
        return values
      }
      input.forEach((raw, index) => {
        const at = `${location}/${index}`
        const parameter = dereference(raw, doc, at)
        if (parameter === null || !object(parameter, at)) return
        keys(
          parameter,
          [
            'name',
            'in',
            'required',
            'schema',
            'content',
            'description',
            'deprecated',
            'example',
            'examples',
            'style',
            'explode',
            'allowReserved',
            'allowEmptyValue',
          ],
          at,
        )
        if (
          typeof parameter.name !== 'string' ||
          !parameter.name ||
          !['path', 'query', 'header', 'cookie'].includes(parameter.in)
        ) {
          error(at, 'Parameter needs a name and valid in value')
          return
        }
        boolean(parameter, 'required', at)
        if (parameter.in === 'path' && parameter.required !== true)
          error(at, 'Path parameter must be required')
        if (has(parameter, 'schema') === has(parameter, 'content'))
          error(at, 'Parameter needs exactly one of schema or content')
        if (has(parameter, 'schema')) scanSchema(parameter.schema, `${at}/schema`)
        const media = has(parameter, 'content')
          ? content(parameter.content, `${at}/content`, true)
          : null
        if (media && media.size !== 1) error(at, 'Parameter content needs exactly one media type')
        const name = parameter.in === 'header' ? parameter.name.toLowerCase() : parameter.name
        const key = `${parameter.in}:${name}`
        if (values.has(key)) error(at, `Duplicate parameter ${key}`)
        values.set(key, { ...parameter, media })
      })
      return values
    }

    for (const [path, raw] of Object.entries(doc.paths)) {
      if (extension(path)) continue
      const at = `${side}/paths/${path}`
      if (!path.startsWith('/')) error(at, 'Path must start with /')
      const item = dereference(raw, doc, at)
      if (item === null || !object(item, at)) continue
      keys(item, [...METHODS, 'summary', 'description', 'parameters', 'servers'], at)
      const sharedParameters = parameters(item.parameters, `${at}/parameters`)
      for (const method of METHODS) {
        if (!has(item, method)) continue
        const op = item[method]
        const location = `${at}/${method}`
        result.operations[side]++
        if (!object(op, location)) continue
        keys(
          op,
          [
            'tags',
            'summary',
            'description',
            'externalDocs',
            'operationId',
            'parameters',
            'requestBody',
            'responses',
            'deprecated',
            'security',
            'servers',
          ],
          location,
        )
        const ownParameters = parameters(op.parameters, `${location}/parameters`)
        const mergedParameters = new Map([...sharedParameters, ...ownParameters])
        let body = null
        if (has(op, 'requestBody')) {
          const rawBody = dereference(op.requestBody, doc, `${location}/requestBody`)
          if (rawBody !== null && object(rawBody, `${location}/requestBody`)) {
            keys(rawBody, ['description', 'required', 'content'], `${location}/requestBody`)
            boolean(rawBody, 'required', `${location}/requestBody`)
            body = {
              required: rawBody.required === true,
              content: content(rawBody.content, `${location}/requestBody/content`, true),
            }
          }
        }
        const responses = new Map()
        if (object(op.responses, `${location}/responses`)) {
          for (const [status, response] of Object.entries(op.responses)) {
            if (extension(status)) continue
            const responseAt = `${location}/responses/${status}`
            if (!/^(?:[1-5](?:\d{2}|XX)|default)$/.test(status))
              error(responseAt, 'Invalid response status')
            const value = dereference(response, doc, responseAt)
            if (value === null || !object(value, responseAt)) continue
            keys(value, ['description', 'content'], responseAt)
            if (typeof value.description !== 'string')
              error(responseAt, 'Response description must be a string')
            responses.set(status, content(value.content, `${responseAt}/content`))
          }
          if (
            !responses.size &&
            !result.manualReview.some((finding) =>
              finding.location.startsWith(`${location}/responses`),
            )
          ) {
            error(`${location}/responses`, 'Operation must declare a response')
          }
        }
        operations.set(`${method.toUpperCase()} ${path}`, {
          parameters: mergedParameters,
          body,
          responses,
          security: op.security ?? doc.security ?? [],
          servers: op.servers ?? item.servers ?? doc.servers ?? [],
        })
      }
    }
    return operations
  }

  const baseOps = inventory(base, 'base')
  const headOps = inventory(head, 'head')
  if (stable(base?.components?.securitySchemes) !== stable(head?.components?.securitySchemes)) {
    manual(
      'security-schemes-changed',
      'components/securitySchemes',
      'Authentication scheme definitions changed; unchanged requirement names do not prove compatibility',
    )
  }
  const ids = new WeakMap()
  let nextId = 0
  const identity = (value) => {
    if (!ids.has(value)) ids.set(value, ++nextId)
    return ids.get(value)
  }
  const active = new Set()
  function schemaValue(input, doc, location) {
    const value = dereference(input, doc, location)
    if (typeof value === 'boolean') return value
    return isObject(value) ? value : null
  }
  function typeSet(schema) {
    const types = new Set(schema.type === undefined ? TYPES : [].concat(schema.type))
    if (types.has('number')) types.add('integer')
    if (schema.nullable === true && schema.type !== undefined) types.add('null')
    return types
  }
  function enumValues(schema) {
    if (has(schema, 'const')) return [schema.const]
    return schema.enum ?? null
  }
  function properties(schema, doc, direction, location) {
    return Object.fromEntries(
      Object.entries(schema.properties ?? {}).filter(([name, input]) => {
        const child = schemaValue(input, doc, `${location}/${name}`)
        return !isObject(child) || !(direction === 'request' ? child.readOnly : child.writeOnly)
      }),
    )
  }

  function compareSchema(oldInput, newInput, direction, location, depth = 0) {
    if (depth > 128) {
      manual('comparison-depth', location, 'Comparison depth limit reached')
      return
    }
    let old = schemaValue(oldInput, base, location)
    let next = schemaValue(newInput, head, location)
    if (old === null || next === null) return
    if (old === false || next === false) {
      if (old !== next && (direction === 'request' ? next === false : old === false)) {
        breaking(
          `${direction}-schema`,
          location,
          'Allowed values changed incompatibly with a false schema',
        )
      }
      return
    }
    old = old === true ? {} : old
    next = next === true ? {} : next
    const pair = `${direction}:${identity(old)}:${identity(next)}`
    if (active.has(pair)) return
    active.add(pair)
    try {
      // Opaque compositions have already been inventoried for manual review.
      if (
        [old, next].some(
          (value) =>
            has(value, 'allOf') ||
            has(value, 'oneOf') ||
            (has(value, 'anyOf') && !nullableBranch(value)),
        )
      )
        return
      const oldBranch = nullableBranch(old)
      const newBranch = nullableBranch(next)
      if (oldBranch || newBranch) {
        const oldAllowsNull = oldBranch || typeSet(old).has('null')
        const newAllowsNull = newBranch || typeSet(next).has('null')
        if (
          direction === 'request'
            ? oldAllowsNull && !newAllowsNull
            : !oldAllowsNull && newAllowsNull
        ) {
          breaking(`${direction}-type`, location, 'Nullability changed incompatibly')
        }
        // Union siblings are intersections, not overrides. Non-annotation siblings need review.
        for (const value of [oldBranch && old, newBranch && next].filter(Boolean)) {
          if (Object.keys(value).some((key) => key !== 'anyOf' && !ANNOTATIONS.has(key))) {
            manual(
              'nullable-union-siblings',
              location,
              'Nullable union assertion siblings are not evaluated',
            )
          }
        }
        const nonNull = (value) => {
          if (!Array.isArray(value.type) || !value.type.includes('null'))
            return { ...value, nullable: false }
          return { ...value, type: value.type.filter((type) => type !== 'null'), nullable: false }
        }
        compareSchema(
          oldBranch ?? nonNull(old),
          newBranch ?? nonNull(next),
          direction,
          location,
          depth + 1,
        )
        return
      }
      const oldTypes = typeSet(old),
        newTypes = typeSet(next)
      const sourceTypes = direction === 'request' ? oldTypes : newTypes
      const targetTypes = direction === 'request' ? newTypes : oldTypes
      if ([...sourceTypes].some((type) => !targetTypes.has(type))) {
        breaking(`${direction}-type`, location, 'Type set changed incompatibly')
      }
      const oldEnum = enumValues(old),
        newEnum = enumValues(next)
      const sourceEnum = direction === 'request' ? oldEnum : newEnum
      const targetEnum = direction === 'request' ? newEnum : oldEnum
      if (
        targetEnum &&
        (!sourceEnum ||
          sourceEnum.some(
            (value) => !targetEnum.some((target) => stable(target) === stable(value)),
          ))
      ) {
        breaking(`${direction}-enum`, location, 'Allowed enum/const values changed incompatibly')
      }
      // Combine inclusive/exclusive numeric limits before comparing; changing spelling
      // alone (e.g. minimum: 1 -> exclusiveMinimum: 0) must not invent a narrowing.
      for (const kind of ['min', 'max']) {
        const key = kind === 'min' ? 'minimum' : 'maximum'
        const exclusiveKey = kind === 'min' ? 'exclusiveMinimum' : 'exclusiveMaximum'
        const values = [old[key], next[key], old[exclusiveKey], next[exclusiveKey]].filter(
          (value) => value !== undefined,
        )
        if (values.some((value) => typeof value !== 'number' || unsafe(value))) continue
        const boundary = (value) => {
          const inclusive = value[key] ?? (kind === 'min' ? -Infinity : Infinity)
          const exclusive = value[exclusiveKey] ?? (kind === 'min' ? -Infinity : Infinity)
          return {
            value: kind === 'min' ? Math.max(inclusive, exclusive) : Math.min(inclusive, exclusive),
            exclusive:
              has(value, exclusiveKey) &&
              (kind === 'min' ? exclusive >= inclusive : exclusive <= inclusive),
          }
        }
        const before = boundary(old),
          after = boundary(next)
        const changed = kind === 'min' ? after.value - before.value : before.value - after.value
        const tightened =
          changed > 0 || (before.value === after.value && !before.exclusive && after.exclusive)
        const loosened =
          changed < 0 || (before.value === after.value && before.exclusive && !after.exclusive)
        if (direction === 'request' ? tightened : loosened)
          breaking(`${direction}-bound`, `${location}/${key}`, 'Numeric bound changed incompatibly')
      }
      for (const [key, kind] of Object.entries(BOUNDS).filter(
        ([key]) => !['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'].includes(key),
      )) {
        const oldBound = old[key] ?? (kind === 'min' ? -Infinity : Infinity)
        const newBound = next[key] ?? (kind === 'min' ? -Infinity : Infinity)
        if (
          (has(old, key) && (typeof oldBound !== 'number' || unsafe(oldBound))) ||
          (has(next, key) && (typeof newBound !== 'number' || unsafe(newBound)))
        )
          continue
        const tightened = kind === 'min' ? newBound > oldBound : newBound < oldBound
        const loosened = kind === 'min' ? newBound < oldBound : newBound > oldBound
        if (direction === 'request' ? tightened : loosened)
          breaking(`${direction}-bound`, `${location}/${key}`, 'Bound changed incompatibly')
      }
      const oldProps = properties(old, base, direction, location)
      const newProps = properties(next, head, direction, location)
      const oldRequired = new Set(
        (old.required ?? []).filter(
          (name) => !has(old.properties ?? {}, name) || has(oldProps, name),
        ),
      )
      const newRequired = new Set(
        (next.required ?? []).filter(
          (name) => !has(next.properties ?? {}, name) || has(newProps, name),
        ),
      )
      const sourceRequired = direction === 'request' ? newRequired : oldRequired
      const targetRequired = direction === 'request' ? oldRequired : newRequired
      for (const name of sourceRequired) {
        if (!targetRequired.has(name))
          breaking(
            `${direction}-required`,
            `${location}/properties/${name}`,
            'Required property guarantee changed incompatibly',
          )
      }
      for (const [name, child] of Object.entries(oldProps)) {
        if (!has(newProps, name)) {
          if (direction === 'response' || next.additionalProperties === false)
            breaking(
              `${direction}-property-removed`,
              `${location}/properties/${name}`,
              'Previously declared property removed',
            )
          else
            compareSchema(
              child,
              next.additionalProperties ?? true,
              direction,
              `${location}/properties/${name}`,
              depth + 1,
            )
        } else
          compareSchema(
            child,
            newProps[name],
            direction,
            `${location}/properties/${name}`,
            depth + 1,
          )
      }
      for (const [name, child] of Object.entries(newProps)) {
        if (!has(oldProps, name)) {
          const additional = old.additionalProperties ?? true
          if (direction === 'request' && additional === true)
            manual(
              'request-property-added-to-open-object',
              `${location}/properties/${name}`,
              'A declared field may constrain values previously accepted as additional properties',
            )
          else
            compareSchema(additional, child, direction, `${location}/properties/${name}`, depth + 1)
        }
      }
      if (has(old, 'items') || has(next, 'items'))
        compareSchema(
          old.items ?? true,
          next.items ?? true,
          direction,
          `${location}/items`,
          depth + 1,
        )
      if (has(old, 'additionalProperties') || has(next, 'additionalProperties'))
        compareSchema(
          old.additionalProperties ?? true,
          next.additionalProperties ?? true,
          direction,
          `${location}/additionalProperties`,
          depth + 1,
        )
    } finally {
      active.delete(pair)
    }
  }

  function compareContent(old, next, direction, location) {
    for (const [media, schema] of old) {
      if (!next.has(media))
        breaking(
          `${direction}-media-removed`,
          `${location}/${media}`,
          'Previously declared media type removed',
        )
      else compareSchema(schema, next.get(media), direction, `${location}/${media}/schema`)
    }
    if (direction === 'response') {
      for (const media of next.keys())
        if (!old.has(media))
          manual(
            'response-media-added',
            `${location}/${media}`,
            'New response representation needs consumer review',
          )
    }
  }

  if (!result.errors.length) {
    for (const [operation, old] of baseOps) {
      const next = headOps.get(operation)
      if (!next) {
        breaking('operation-removed', operation, 'Previously declared path/method removed')
        continue
      }
      result.operations.compared++
      for (const field of ['security', 'servers'])
        if (stable(old[field]) !== stable(next[field]))
          manual(
            `${field}-changed`,
            operation,
            'Effective security/server changes are outside structural comparison',
          )
      for (const [key, parameter] of next.parameters) {
        const previous = old.parameters.get(key)
        const location = `${operation}/parameters/${key}`
        if (parameter.required === true && previous?.required !== true)
          breaking(
            'request-parameter-required',
            location,
            'Existing operation now requires a parameter',
          )
        if (!previous) continue
        for (const field of ['style', 'explode', 'allowReserved', 'allowEmptyValue'])
          if (stable(previous[field]) !== stable(parameter[field]))
            manual(
              'parameter-serialization',
              location,
              `${field} changed; serialization is not evaluated`,
            )
        if (previous.media && parameter.media)
          compareContent(previous.media, parameter.media, 'request', location)
        else if (previous.media || parameter.media)
          manual(
            'parameter-representation',
            location,
            'Parameter changed between schema and content',
          )
        else compareSchema(previous.schema, parameter.schema, 'request', location)
      }
      if (next.body?.required && !old.body?.required)
        breaking(
          'request-body-required',
          `${operation}/requestBody`,
          'Existing operation now requires a request body',
        )
      if (old.body && next.body)
        compareContent(
          old.body.content,
          next.body.content,
          'request',
          `${operation}/requestBody/content`,
        )
      else if (old.body && !next.body)
        manual('request-body-removed', operation, 'Removed request body needs consumer review')
      for (const [status, response] of old.responses) {
        if (!next.responses.has(status))
          breaking(
            'response-removed',
            `${operation}/responses/${status}`,
            'Previously declared response removed',
          )
        else
          compareContent(
            response,
            next.responses.get(status),
            'response',
            `${operation}/responses/${status}/content`,
          )
      }
      for (const status of next.responses.keys())
        if (!old.responses.has(status))
          manual(
            'response-added',
            `${operation}/responses/${status}`,
            'New HTTP outcome needs consumer review',
          )
    }
  }
  result.status = result.errors.length
    ? 'invalid'
    : result.breakingChanges.length
      ? 'breaking'
      : result.manualReview.length
        ? 'manual-review'
        : 'compatible'
  return result
}

export async function main(args = process.argv.slice(2)) {
  const usage = 'Usage: node scripts/openapi-compatibility.mjs --base FILE --head FILE'
  const files = {}
  try {
    for (let index = 0; index < args.length; index += 2) {
      const flag = args[index]
      if (
        !['--base', '--head'].includes(flag) ||
        has(files, flag) ||
        !args[index + 1] ||
        args[index + 1].startsWith('--')
      )
        throw new Error(usage)
      files[flag] = args[index + 1]
    }
    if (!files['--base'] || !files['--head']) throw new Error(usage)
    const read = async (flag) => {
      try {
        return JSON.parse(await readFile(files[flag], 'utf8'))
      } catch (cause) {
        throw new Error(`${flag} ${files[flag]}: ${cause.message}`)
      }
    }
    const [base, head] = await Promise.all([read('--base'), read('--head')])
    const report = compareOpenApi(base, head)
    console.error(
      `OpenAPI compatibility: ${report.status}; operations ${report.operations.base}/${report.operations.head}, compared ${report.operations.compared}; breaking ${report.breakingChanges.length}; manual-review ${report.manualReview.length}; errors ${report.errors.length} (limited scope)`,
    )
    console.log(JSON.stringify(report, null, 2))
    return { compatible: 0, breaking: 1, 'manual-review': 2, invalid: 3 }[report.status]
  } catch (cause) {
    console.error(`OpenAPI compatibility input error: ${cause.message}`)
    return 3
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = await main()
}
