import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { compareOpenApi } from '../openapi-compatibility.mjs'

const clone = (value) => structuredClone(value)
const content = (schema) => ({ 'application/json': { schema } })
const request = (doc) => doc.paths['/assets'].post.requestBody.content['application/json'].schema
const response = (doc) =>
  doc.paths['/assets'].post.responses['200'].content['application/json'].schema
const operation = (doc) => doc.paths['/assets'].post
function fixture() {
  return {
    openapi: '3.1.0',
    info: { title: 'Fixture', version: '1' },
    paths: {
      '/assets': {
        post: {
          parameters: [{ name: 'page', in: 'query', required: false, schema: { type: 'integer' } }],
          requestBody: {
            required: false,
            content: content({
              type: 'object',
              required: ['name'],
              properties: {
                name: { type: 'string' },
                state: { type: 'string', enum: ['DRAFT', 'PUBLISHED'] },
              },
            }),
          },
          responses: {
            200: {
              description: 'OK',
              content: content({
                type: 'object',
                required: ['id', 'state'],
                properties: {
                  id: { type: 'integer' },
                  state: { type: 'string', enum: ['DRAFT', 'PUBLISHED'] },
                  note: { type: 'string' },
                },
              }),
            },
          },
        },
      },
    },
  }
}
function changed(edit) {
  const base = fixture(),
    head = clone(base)
  edit(head, base)
  return compareOpenApi(base, head)
}
function expectBreaking(report, code) {
  assert.equal(report.status, 'breaking', JSON.stringify(report))
  assert.ok(
    report.breakingChanges.some((finding) => finding.code === code),
    JSON.stringify(report),
  )
  assert.deepEqual(report.errors, [])
}

test('test_comparison_is_pure_and_counts_every_operation', () => {
  const base = fixture(),
    head = clone(base)
  const before = clone({ base, head })
  const report = compareOpenApi(base, head)
  assert.equal(report.status, 'compatible')
  assert.deepEqual(report.operations, { base: 1, head: 1, compared: 1 })
  assert.deepEqual({ base, head }, before)
  assert.deepEqual(report.breakingChanges, [])
  assert.deepEqual(report.manualReview, [])
})

test('test_same_security_requirement_with_changed_scheme_requires_manual_review', () => {
  const base = fixture()
  base.security = [{ session: [] }]
  base.components = { securitySchemes: { session: { type: 'http', scheme: 'bearer' } } }
  const head = clone(base)
  assert.equal(compareOpenApi(base, head).status, 'compatible')
  head.components.securitySchemes.session = { type: 'apiKey', in: 'cookie', name: 'session' }
  const report = compareOpenApi(base, head)
  assert.equal(report.status, 'manual-review')
  assert.ok(report.manualReview.some((item) => item.code === 'security-schemes-changed'))
})

for (const method of ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']) {
  test(`test_removed_${method}_operation_is_breaking`, () => {
    const base = fixture(),
      head = fixture()
    base.paths['/other'] = { [method]: clone(operation(base)) }
    const report = compareOpenApi(base, head)
    expectBreaking(report, 'operation-removed')
    assert.equal(report.breakingChanges[0].location, `${method.toUpperCase()} /other`)
    assert.deepEqual(report.operations, { base: 2, head: 1, compared: 1 })
  })
}
test('test_removed_method_on_retained_path_is_breaking', () => {
  expectBreaking(
    changed((head, base) => {
      base.paths['/assets'].get = clone(operation(base))
    }),
    'operation-removed',
  )
})

for (const parameter of [
  { name: 'token', in: 'header', required: true, schema: { type: 'string' } },
  { name: 'page', in: 'query', required: true, schema: { type: 'integer' } },
]) {
  test(`test_newly_required_${parameter.in}_parameter_is_breaking`, () => {
    expectBreaking(
      changed((head) => {
        operation(head).parameters = [parameter]
      }),
      'request-parameter-required',
    )
  })
}
test('test_path_parameters_inherit_and_operation_parameters_override', () => {
  const base = fixture(),
    head = clone(base)
  base.paths['/assets'].parameters = [
    { name: 'filter', in: 'query', required: false, schema: { type: 'string' } },
  ]
  head.paths['/assets'].parameters = [
    { name: 'filter', in: 'query', required: true, schema: { type: 'string' } },
  ]
  expectBreaking(compareOpenApi(base, head), 'request-parameter-required')
  operation(head).parameters.push(clone(base.paths['/assets'].parameters[0]))
  assert.equal(compareOpenApi(base, head).status, 'compatible')
})
test('test_header_parameter_names_are_case_insensitive', () => {
  assert.equal(
    changed((head, base) => {
      operation(base).parameters = [
        { name: 'X-Filter', in: 'header', required: true, schema: { type: 'string' } },
      ]
      operation(head).parameters = [
        { name: 'x-filter', in: 'header', required: true, schema: { type: 'string' } },
      ]
    }).status,
    'compatible',
  )
})
for (const absent of [false, true]) {
  test(`test_required_body_${absent ? 'added' : 'tightened'}_is_breaking`, () => {
    expectBreaking(
      changed((head, base) => {
        if (absent) delete operation(base).requestBody
        operation(head).requestBody.required = true
      }),
      'request-body-required',
    )
  })
}
for (const field of ['state', 'new_field']) {
  test(`test_request_${field}_becoming_required_is_breaking`, () => {
    expectBreaking(
      changed((head) => {
        request(head).required.push(field)
      }),
      'request-required',
    )
  })
}
test('test_nested_request_required_field_and_response_array_items_are_compared', () => {
  const base = fixture(),
    head = clone(base)
  request(base).properties.child = { type: 'object', properties: { value: { type: 'string' } } }
  request(head).properties.child = { ...clone(request(base).properties.child), required: ['value'] }
  response(base).properties.rows = {
    type: 'array',
    items: { type: 'object', properties: { label: { type: 'string' } } },
  }
  response(head).properties.rows = { type: 'array', items: { type: 'object', properties: {} } }
  const report = compareOpenApi(base, head)
  expectBreaking(report, 'request-required')
  expectBreaking(report, 'response-property-removed')
  assert.ok(
    report.breakingChanges.some((finding) =>
      finding.location.endsWith('/rows/items/properties/label'),
    ),
  )
})

for (const [direction, before, after, code] of [
  ['request', { type: 'number' }, { type: 'integer' }, 'request-type'],
  ['request', {}, { type: 'string' }, 'request-type'],
  ['response', { type: 'integer' }, { type: 'number' }, 'response-type'],
  ['response', { type: 'string' }, {}, 'response-type'],
  ['request', { type: ['string', 'null'] }, { type: 'string' }, 'request-type'],
  ['response', { type: 'string' }, { type: ['string', 'null'] }, 'response-type'],
  ['request', { type: 'string', nullable: true }, { type: 'string' }, 'request-type'],
  ['response', { type: 'string' }, { type: 'string', nullable: true }, 'response-type'],
]) {
  test(`test_${direction}_type_direction_${JSON.stringify(before)}_${JSON.stringify(after)}`, () => {
    expectBreaking(
      changed((head, base) => {
        const get = direction === 'request' ? request : response
        get(base).properties.value = before
        get(head).properties.value = after
      }),
      code,
    )
  })
}
for (const [direction, before, after] of [
  ['request', ['DRAFT', 'PUBLISHED'], ['DRAFT']],
  ['response', ['DRAFT'], ['DRAFT', 'PUBLISHED']],
  ['request', null, ['DRAFT']],
  ['response', ['DRAFT'], null],
]) {
  test(`test_${direction}_enum_direction_${before}_${after}`, () => {
    expectBreaking(
      changed((head, base) => {
        const get = direction === 'request' ? request : response
        get(base).properties.state = { type: 'string', ...(before && { enum: before }) }
        get(head).properties.state = { type: 'string', ...(after && { enum: after }) }
      }),
      `${direction}-enum`,
    )
  })
}
test('test_const_uses_the_same_request_response_direction_as_enum', () => {
  expectBreaking(
    changed((head) => {
      request(head).properties.state = { type: 'string', const: 'DRAFT' }
    }),
    'request-enum',
  )
  assert.equal(
    changed((head) => {
      response(head).properties.state = { type: 'string', const: 'DRAFT' }
    }).status,
    'compatible',
  )
})
test('test_compatible_extensions_and_widened_requests_narrowed_responses_pass', () => {
  const report = changed((head, base) => {
    request(base).additionalProperties = false
    request(head).additionalProperties = false
    request(head).properties.state.enum.push('RETIRED')
    response(head).properties.state.enum = ['DRAFT']
    request(head).properties.note = { type: 'string' }
    response(head).properties.extra = { type: 'string' }
    delete request(head).required
    operation(head).parameters.push({ name: 'filter', in: 'query', schema: { type: 'string' } })
    operation(head).parameters[0].schema.type = 'number'
    head.paths['/new'] = { get: { responses: { 200: { description: 'OK' } } } }
  })
  assert.equal(report.status, 'compatible', JSON.stringify(report))
  assert.deepEqual(report.operations, { base: 1, head: 2, compared: 1 })
})
test('test_declared_fields_are_compared_with_typed_additional_properties', () => {
  for (const direction of ['request', 'response']) {
    const select = direction === 'request' ? request : response
    for (const removed of [false, true]) {
      const base = fixture(),
        head = clone(base)
      for (const doc of [base, head]) select(doc).additionalProperties = { type: 'integer' }
      select(removed ? base : head).properties.extra = { type: 'string' }
      const report = compareOpenApi(base, head)
      expectBreaking(
        report,
        direction === 'response' && removed ? 'response-property-removed' : `${direction}-type`,
      )
    }
  }
})
test('test_new_request_field_on_an_open_object_requires_review', () => {
  const report = changed((head) => {
    request(head).properties.extra = { type: 'string' }
  })
  assert.equal(report.status, 'manual-review')
  assert.ok(
    report.manualReview.some((item) => item.code === 'request-property-added-to-open-object'),
  )
})
test('test_new_response_field_cannot_escape_a_closed_base_contract', () => {
  expectBreaking(
    changed((head, base) => {
      response(base).additionalProperties = false
      response(head).additionalProperties = false
      response(head).properties.extra = { type: 'string' }
    }),
    'response-schema',
  )
})
test('test_response_deleting_optional_or_required_fields_is_breaking', () => {
  for (const field of ['id', 'note'])
    expectBreaking(
      changed((head) => {
        delete response(head).properties[field]
      }),
      'response-property-removed',
    )
})
test('test_response_required_becoming_optional_is_breaking', () => {
  expectBreaking(
    changed((head) => {
      response(head).required = ['id']
    }),
    'response-required',
  )
})
test('test_read_only_write_only_fields_follow_transport_direction', () => {
  assert.equal(
    changed((head, base) => {
      request(base).properties.secret = { type: 'string', readOnly: true }
      request(head).properties.secret = { type: 'string', readOnly: true }
      request(head).required.push('secret')
      response(base).properties.secret = { type: 'string', writeOnly: true }
      response(base).required.push('secret')
    }).status,
    'compatible',
  )
  expectBreaking(
    changed((head) => {
      response(head).properties.id.writeOnly = true
    }),
    'response-property-removed',
  )
})
test('test_map_values_closed_objects_and_boolean_schemas_follow_direction', () => {
  expectBreaking(
    changed((head) => {
      request(head).additionalProperties = false
    }),
    'request-schema',
  )
  expectBreaking(
    changed((head, base) => {
      response(base).additionalProperties = { type: 'string' }
      response(head).additionalProperties = true
    }),
    'response-type',
  )
  expectBreaking(
    changed((head, base) => {
      request(base).additionalProperties = { type: 'number' }
      request(head).additionalProperties = { type: 'integer' }
    }),
    'request-type',
  )
  assert.equal(
    changed((head, base) => {
      request(base).additionalProperties = false
      request(head).additionalProperties = true
    }).status,
    'compatible',
  )
})

test('test_local_refs_resolve_components_parameters_bodies_responses_and_path_items', () => {
  const base = fixture()
  base.components = {
    schemas: { 'Asset/Name~1': { type: 'string', enum: ['A', 'B'] } },
    parameters: { Page: clone(operation(base).parameters[0]) },
    requestBodies: { Body: clone(operation(base).requestBody) },
    responses: { Asset: clone(operation(base).responses['200']) },
    pathItems: { Assets: clone(base.paths['/assets']) },
  }
  const path = base.components.pathItems.Assets.post
  path.parameters = [{ $ref: '#/components/parameters/Page' }]
  path.requestBody = { $ref: '#/components/requestBodies/Body' }
  path.responses['200'] = { $ref: '#/components/responses/Asset' }
  base.components.requestBodies.Body.content['application/json'].schema.properties.name = {
    $ref: '#/components/schemas/Asset~1Name~01',
  }
  base.paths['/assets'] = { $ref: '#/components/pathItems/Assets' }
  const head = clone(base)
  head.components.schemas['Asset/Name~1'].enum = ['A']
  expectBreaking(compareOpenApi(base, head), 'request-enum')
  assert.equal(compareOpenApi(base, clone(base)).status, 'compatible')
})
test('test_recursive_refs_terminate_and_still_find_nested_changes', () => {
  const base = fixture()
  base.components = {
    schemas: {
      Node: {
        type: 'object',
        properties: {
          value: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/components/schemas/Node' } },
        },
      },
    },
  }
  request(base).properties.tree = { $ref: '#/components/schemas/Node' }
  response(base).properties.tree = { $ref: '#/components/schemas/Node' }
  const head = clone(base)
  assert.equal(compareOpenApi(base, head).status, 'compatible')
  head.components.schemas.Node.required = ['value']
  expectBreaking(compareOpenApi(base, head), 'request-required')
  head.components.schemas.Node.properties.value.type = 'integer'
  expectBreaking(compareOpenApi(base, head), 'response-type')
})
test('test_nullable_ref_union_is_supported_and_plain_type_arrays_are_equivalent', () => {
  const base = fixture()
  base.components = { schemas: { Name: { type: 'string' } } }
  request(base).properties.name = {
    anyOf: [{ $ref: '#/components/schemas/Name' }, { type: 'null' }],
  }
  const head = clone(base)
  request(head).properties.name = { type: ['string', 'null'] }
  assert.equal(compareOpenApi(base, head).status, 'compatible')
  assert.equal(compareOpenApi(head, base).status, 'compatible')
  request(head).properties.name = { type: 'string' }
  expectBreaking(compareOpenApi(base, head), 'request-type')
})
test('test_nullable_response_direction_is_checked_after_resolving_refs', () => {
  expectBreaking(
    changed((head) => {
      head.components = { schemas: { Name: { type: 'string' } } }
      response(head).properties.note = {
        anyOf: [{ type: 'null' }, { $ref: '#/components/schemas/Name' }],
      }
    }),
    'response-type',
  )
  assert.equal(
    changed((head, base) => {
      response(base).properties.note = { anyOf: [{ type: 'null' }, { type: 'string' }] }
      response(head).properties.note = { type: 'string' }
    }).status,
    'compatible',
  )
})
test('test_general_composition_is_opaque_instead_of_inventing_a_type_break', () => {
  const report = changed((head, base) => {
    request(base).properties.name = { anyOf: [{ type: 'string' }, { type: 'integer' }] }
    request(head).properties.name = { type: ['string', 'integer'] }
  })
  assert.equal(report.status, 'manual-review')
  assert.deepEqual(report.breakingChanges, [])
})

for (const [keyword, value] of [
  ['allOf', [{ type: 'string' }]],
  ['oneOf', [{ type: 'string' }, { type: 'integer' }]],
  ['anyOf', [{ type: 'string' }, { type: 'integer' }]],
  ['pattern', '^A'],
  ['format', 'date-time'],
  ['uniqueItems', true],
  ['unevaluatedProperties', false],
]) {
  test(`test_unsupported_${keyword}_is_manual_even_on_an_added_optional_field`, () => {
    const report = changed((head) => {
      request(head).properties.extra = { [keyword]: value }
    })
    assert.equal(report.status, 'manual-review', JSON.stringify(report))
    assert.ok(report.manualReview.some((finding) => finding.location.endsWith(`/${keyword}`)))
    assert.deepEqual(report.breakingChanges, [])
  })
}
test('test_unsupported_nullable_siblings_on_new_operations_are_not_silently_passed', () => {
  const report = changed((head) => {
    head.paths['/new'] = { post: clone(operation(head)) }
    head.paths['/new'].post.requestBody.content['application/json'].schema = {
      anyOf: [{ type: 'string' }, { type: 'null' }],
      maxLength: 10,
    }
  })
  assert.equal(report.status, 'manual-review')
  assert.ok(report.manualReview.some((finding) => finding.code === 'nullable-union-siblings'))
})
test('test_unsupported_external_refs_and_ref_only_cycles_require_manual_review', () => {
  const external = changed((head) => {
    request(head).properties.name = { $ref: 'other.json#/Asset' }
  })
  assert.equal(external.status, 'manual-review')
  assert.ok(external.manualReview.some((finding) => finding.code === 'external-or-anchor-ref'))
  const base = fixture()
  base.components = {
    schemas: { A: { $ref: '#/components/schemas/B' }, B: { $ref: '#/components/schemas/A' } },
  }
  request(base).properties.name = { $ref: '#/components/schemas/A' }
  const cyclic = compareOpenApi(base, clone(base))
  assert.equal(cyclic.status, 'manual-review')
  assert.ok(cyclic.manualReview.some((finding) => finding.code === 'ref-cycle'))
})
test('test_unresolved_refs_and_refs_to_invalid_values_are_invalid', () => {
  for (const value of [
    { $ref: '#/components/schemas/Missing' },
    { $ref: '#/components/schemas/Bad' },
  ]) {
    const report = changed((head) => {
      head.components = { schemas: { Bad: null } }
      request(head).properties.name = value
    })
    assert.equal(report.status, 'invalid')
    assert.ok(report.errors.length)
  }
})
test('test_ref_assertion_siblings_cannot_be_misreported_as_compatible', () => {
  const report = changed((head) => {
    head.components = { schemas: { Name: { type: 'string' } } }
    request(head).properties.name = { $ref: '#/components/schemas/Name', enum: ['A'] }
  })
  assert.equal(report.status, 'manual-review')
  assert.ok(report.manualReview.some((finding) => finding.code === 'ref-siblings'))
})
test('test_unsafe_integer_bounds_are_manual_even_when_parsing_erases_the_difference', () => {
  const base = fixture()
  operation(base).parameters[0].schema.maximum = Number.MAX_SAFE_INTEGER
  const raw = JSON.stringify(base)
  const first = JSON.parse(raw.replace(String(Number.MAX_SAFE_INTEGER), '9223372036854775807'))
  const second = JSON.parse(raw.replace(String(Number.MAX_SAFE_INTEGER), '9223372036854775806'))
  assert.equal(
    operation(first).parameters[0].schema.maximum,
    operation(second).parameters[0].schema.maximum,
  )
  const report = compareOpenApi(first, second)
  assert.equal(report.status, 'manual-review')
  assert.ok(
    report.manualReview.some(
      (finding) => finding.code === 'unsafe-number' && finding.location.endsWith('/maximum'),
    ),
  )
  assert.equal(
    changed((head) => {
      request(head).properties.large = { enum: [9223372036854776000] }
    }).status,
    'manual-review',
  )
})
test('test_new_unsafe_bound_is_manual_through_cli_without_precision_claim', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'knowledge-openapi-unsafe-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const basePath = join(directory, 'base.json'),
    headPath = join(directory, 'head.json')
  const doc = fixture()
  writeFileSync(basePath, JSON.stringify(doc))
  operation(doc).parameters[0].schema.maximum = Number.MAX_SAFE_INTEGER
  writeFileSync(
    headPath,
    JSON.stringify(doc).replace(String(Number.MAX_SAFE_INTEGER), '9223372036854775807'),
  )
  const execution = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('../openapi-compatibility.mjs', import.meta.url)),
      '--base',
      basePath,
      '--head',
      headPath,
    ],
    { encoding: 'utf8', timeout: 10_000 },
  )
  assert.equal(execution.status, 2)
  assert.match(execution.stderr, /manual-review 1/)
  const report = JSON.parse(execution.stdout)
  assert.equal(report.status, 'manual-review')
  assert.deepEqual(report.breakingChanges, [])
  assert.equal(report.manualReview[0].code, 'unsafe-number')
})
test('test_safe_bounds_are_directional_and_inclusive_exclusive_limits_are_combined', () => {
  expectBreaking(
    changed((head) => {
      request(head).properties.name.maxLength = 10
    }),
    'request-bound',
  )
  expectBreaking(
    changed((head, base) => {
      response(base).properties.note.maxLength = 10
      response(head).properties.note.maxLength = 20
    }),
    'response-bound',
  )
  assert.equal(
    changed((head, base) => {
      operation(base).parameters[0].schema.minimum = 0
      operation(head).parameters[0].schema.exclusiveMinimum = -1
    }).status,
    'compatible',
  )
  expectBreaking(
    changed((head, base) => {
      operation(base).parameters[0].schema.minimum = 0
      operation(head).parameters[0].schema.exclusiveMinimum = 0
    }),
    'request-bound',
  )
})
test('test_media_response_security_and_serialization_gaps_are_visible', () => {
  expectBreaking(
    changed((head) => {
      operation(head).requestBody.content = { 'text/plain': { schema: { type: 'string' } } }
    }),
    'request-media-removed',
  )
  expectBreaking(
    changed((head) => {
      operation(head).responses = { 201: { description: 'Created' } }
    }),
    'response-removed',
  )
  for (const edit of [
    (head) => {
      operation(head).security = [{ bearer: [] }]
    },
    (head) => {
      operation(head).parameters[0].style = 'form'
    },
    (head) => {
      operation(head).callbacks = {}
    },
    (head) => {
      head.paths['/assets'].connect = {}
    },
    (head) => {
      operation(head).responses['200'].headers = {}
    },
    (head) => {
      head.paths['/external'] = { $ref: 'external.json' }
    },
  ])
    assert.equal(changed(edit).status, 'manual-review')
})
test('test_invalid_inputs_and_malformed_operations_never_pass_or_throw', () => {
  for (const value of [null, [], {}, { openapi: '3.1.0' }, { openapi: '3.1.0', paths: [] }]) {
    assert.equal(compareOpenApi(value, fixture()).status, 'invalid')
    assert.equal(compareOpenApi(fixture(), value).status, 'invalid')
  }
  for (const edit of [
    (head) => {
      operation(head).responses = {}
    },
    (head) => {
      delete operation(head).responses
    },
    (head) => {
      head.paths['/bad'] = { get: null }
    },
    (head) => {
      operation(head).parameters = {}
    },
    (head) => {
      operation(head).parameters.push(clone(operation(head).parameters[0]))
    },
    (head) => {
      operation(head).parameters[0].required = 'yes'
    },
    (head) => {
      request(head).required = 'name'
    },
    (head) => {
      request(head).properties.name.enum = []
    },
    (head) => {
      request(head).properties.name.type = 'invalid'
    },
    (head) => {
      request(head).items = []
    },
    (head) => {
      request(head).maxLength = -1
    },
    (head) => {
      operation(head).requestBody.content = {}
    },
  ])
    assert.equal(changed(edit).status, 'invalid')
})

test('test_cli_reports_exit_codes_local_files_and_invalid_arguments', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'knowledge-openapi-compat-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const basePath = join(directory, 'base file.json'),
    headPath = join(directory, 'head file.json')
  const script = fileURLToPath(new URL('../openapi-compatibility.mjs', import.meta.url))
  const base = fixture()
  writeFileSync(basePath, JSON.stringify(base))
  const run = (args = ['--head', headPath, '--base', basePath]) =>
    spawnSync(process.execPath, [script, ...args], {
      cwd: directory,
      encoding: 'utf8',
      timeout: 10_000,
    })
  const put = (value) => writeFileSync(headPath, JSON.stringify(value))
  put(base)
  let execution = run()
  assert.equal(execution.status, 0, execution.stderr)
  assert.equal(JSON.parse(execution.stdout).status, 'compatible')
  const breaking = clone(base)
  delete response(breaking).properties.note
  put(breaking)
  execution = run()
  assert.equal(execution.status, 1)
  assert.equal(JSON.parse(execution.stdout).status, 'breaking')
  const manual = clone(base)
  request(manual).properties.name.pattern = '^A'
  put(manual)
  execution = run()
  assert.equal(execution.status, 2)
  assert.equal(JSON.parse(execution.stdout).status, 'manual-review')
  assert.match(
    execution.stderr,
    /operations 1\/1, compared 1; breaking 0; manual-review 1; errors 0/,
  )
  put({})
  execution = run()
  assert.equal(execution.status, 3)
  assert.equal(JSON.parse(execution.stdout).status, 'invalid')
  writeFileSync(headPath, '{invalid')
  execution = run()
  assert.equal(execution.status, 3)
  assert.match(execution.stderr, /--head.*head file.json/)
  assert.equal(execution.stdout, '')
  for (const args of [
    [],
    ['--base', basePath],
    ['--base', basePath, '--head'],
    ['--base', basePath, '--base', headPath],
    ['--base', basePath, '--head', headPath, '--other', 'x'],
  ]) {
    execution = run(args)
    assert.equal(execution.status, 3)
    assert.match(execution.stderr, /Usage:/)
  }
  execution = run(['--base', join(directory, 'missing.json'), '--head', headPath])
  assert.equal(execution.status, 3)
  assert.match(execution.stderr, /--base.*missing.json/)
})
