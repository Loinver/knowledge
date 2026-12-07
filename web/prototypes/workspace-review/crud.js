/* Isolated interaction design. Synthetic data, memory only, no API requests. */
;(() => {
  const app = document.getElementById('app')
  const params = new URLSearchParams(location.search)
  const s = {
    lang: params.get('lang') === 'en' ? 1 : 0,
    theme: params.get('theme') || 'light',
    view: location.hash === '#table' || !location.hash ? 'table' : 'detail',
    selected: 'department',
    q: '',
    status: '',
    domain: '',
    page: 1,
    size: 5,
    inspector: null,
    advanced: false,
    density: 'comfortable',
    checks: new Set(),
    selectedOnly: false,
    columns: { domain: true, relations: true, updated: true },
    tab: 'properties',
    propQuery: '',
    expanded: null,
    mode: 'normal',
    modal: null,
    draft: null,
    initial: null,
    errors: {},
    discard: false,
    busy: false,
    saved: null,
  }
  const t = (k) => (window.reviewMessages[k] || [k, k])[s.lang]
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  const paths = {
    search: 'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    close: 'm6 6 12 12 M18 6 6 18',
    chevron: 'm9 5 7 7-7 7',
    plus: 'M12 5v14 M5 12h14',
    back: 'M20 12H4 m6-6-6 6 6 6',
    panel: 'M3 4h18v16H3z M15 4v16',
    edit: 'm4 16 12-12 4 4-12 12H4v-4Z',
    moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
    globe: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20 M2 12h20 M12 2c-5 5-5 15 0 20 5-5 5-15 0-20',
  }
  const icon = (k) =>
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k] || paths.chevron}"/></svg>`
  const btn = (key, action, style = '', extra = '') =>
    `<button type="button" class="btn ${style}" data-action="${action}" ${extra}>${t(key)}</button>`
  const iconBtn = (key, action, name) =>
    `<button type="button" class="btn ghost icon-only" data-action="${action}" aria-label="${t(key)}" title="${t(key)}">${icon(name)}</button>`
  const badge = (status) => `<span class="badge ${status}">${t(status)}</span>`
  const clone = (x) => JSON.parse(JSON.stringify(x))
  const property = (name, zh, en, datatype = 'string', nullable = false) => ({
    name,
    zh,
    en,
    definitionZh: '',
    definitionEn: '',
    datatype,
    nullable,
    default: '',
    minCount: nullable ? '' : '1',
    maxCount: '1',
    minValue: '',
    maxValue: '',
    clause: '',
    dictionary: '',
    dictionaryVersion: '',
  })
  const entities = [
    ['people', 'Person', 'business', 'published', 3, 3],
    ['organization', 'Organization', 'business', 'published', 2, 2],
    ['department', 'Department', 'business', 'draft', 4, 2],
    ['project', 'Project', 'operations', 'published', 2, 4],
    ['contract', 'Contract', 'procurement', 'draft', 1, 2],
    ['document', 'Document', 'operations', 'published', 1, 1],
    ['address', 'Address', 'business', 'published', 1, 0],
    ['supplier', 'Supplier', 'procurement', 'draft', 2, 1],
  ].map(([id, name, domain, status, revision, relations], i) => ({
    id,
    name,
    domain,
    status,
    revision,
    relations,
    zh: tFor(id, 0),
    en: tFor(id, 1),
    definitionZh: tFor(id === 'people' ? 'personDesc' : `${id}Desc`, 0),
    definitionEn: tFor(id === 'people' ? 'personDesc' : `${id}Desc`, 1),
    updated: `2026-12-0${4 - Math.floor(i / 3)} 14:${String(48 - i * 4).padStart(2, '0')}`,
    namespace: 'org',
    props: [
      property(
        `${name}Code`,
        id === 'department' ? '部门编码' : '业务编号',
        id === 'department' ? 'Department code' : 'Business identifier',
      ),
      property('DisplayName', '显示名称', 'Display name'),
      property('Description', '说明', 'Description', 'string', true),
    ],
  }))
  entities.find((a) => a.id === 'department').props[0].definitionZh = tFor(
    'crudPropertyDefinition',
    0,
  )
  entities.find((a) => a.id === 'department').props[0].definitionEn = tFor(
    'crudPropertyDefinition',
    1,
  )
  function tFor(k, lang) {
    return (window.reviewMessages[k] || [k, k])[lang]
  }
  const current = () => entities.find((a) => a.id === s.selected) || entities[2]
  const label = (a) => (s.lang ? a.en || a.zh : a.zh || a.en)
  const definition = (a) =>
    s.lang ? a.definitionEn || a.definitionZh : a.definitionZh || a.definitionEn
  const iri = (a) => `https://example.org/${a.namespace}#${a.name}`
  const writable = () => s.mode !== 'readonly' && current().status === 'draft'
  const filtered = () =>
    entities.filter(
      (a) =>
        (!s.q ||
          [a.name, a.zh, a.en, iri(a)].join(' ').toLowerCase().includes(s.q.toLowerCase())) &&
        (!s.status || a.status === s.status) &&
        (!s.domain || a.domain === s.domain) &&
        (!s.selectedOnly || s.checks.has(a.id)),
    )
  const visible = () => filtered().slice((s.page - 1) * s.size, s.page * s.size)
  const changeCount = () =>
    s.draft ? Object.keys(s.draft).filter((k) => s.draft[k] !== s.initial[k]).length : 0
  let historyIndex = 0,
    restoringHistory = false,
    pendingHistoryDelta = null
  const stateForHistory = () => ({
    crudIndex: historyIndex,
    view: s.view,
    selected: s.selected,
    q: s.q,
    status: s.status,
    domain: s.domain,
    page: s.page,
    size: s.size,
    inspector: s.inspector,
    tab: s.tab,
    scroll: document.querySelector('.crud-main')?.scrollTop || 0,
  })
  function syncHistory() {
    history.replaceState(stateForHistory(), '')
  }
  function navigate(view, selected = s.selected) {
    syncHistory()
    historyIndex++
    s.view = view
    s.selected = selected
    s.expanded = null
    s.propQuery = ''
    history.pushState(stateForHistory(), '', `${location.pathname + location.search}#${view}`)
    render()
    document.querySelector('main').focus({ preventScroll: true })
  }
  function tableControls() {
    const rows = filtered()
    const pageRows = visible()
    return `<div class="crud-table-tools">${s.checks.size ? `<strong>${t('crudVisible')} ${s.checks.size}</strong>${btn('clear', 'clear-selection', 'ghost small-btn')}${btn('crudSelectedOnly', 'selected-only', 'ghost small-btn', `aria-pressed="${s.selectedOnly}"`)}<span>${t('crudScope')}</span>` : `<span>${rows.length} ${t('crudRecords')}</span>`}<span class="spacer"></span><label for="density">${t('crudDensity')}</label><select id="density"><option value="comfortable" ${s.density === 'comfortable' ? 'selected' : ''}>${t('crudComfortable')}</option><option value="compact" ${s.density === 'compact' ? 'selected' : ''}>${t('crudCompact')}</option></select><details class="crud-columns"><summary>${t('crudColumns')}</summary><div>${[
      ['domain', 'domain'],
      ['relations', 'crudRelations'],
      ['updated', 'updated'],
    ]
      .map(
        ([key, title]) =>
          `<label><input type="checkbox" data-column="${key}" ${s.columns[key] ? 'checked' : ''}/>${t(title)}</label>`,
      )
      .join(
        '',
      )}</div></details></div><div class="crud-table-scroll"><table class="crud-table ${s.density === 'compact' ? 'compact' : ''}"><thead><tr><th class="check-col"><input type="checkbox" id="select-page" aria-label="${t('crudScope')}" ${pageRows.length && pageRows.every((a) => s.checks.has(a.id)) ? 'checked' : ''}/></th><th class="name-col">${t('name')}</th><th class="status-col">${t('status')}</th><th class="version-col">${t('version')}</th><th class="small-col">${t('propertyCount')}</th>${s.columns.relations ? `<th class="small-col">${t('crudRelations')}</th>` : ''}${s.columns.domain ? `<th class="domain-col">${t('domain')}</th>` : ''}${s.columns.updated ? `<th class="date-col">${t('updated')}</th>` : ''}<th class="action-col">${t('action')}</th></tr></thead><tbody>${pageRows.map((a) => `<tr data-record="${a.id}" class="${s.inspector === a.id ? 'selected' : ''}"><td class="check-col"><input type="checkbox" data-check="${a.id}" aria-label="${t('selected')} ${esc(label(a))}" ${s.checks.has(a.id) ? 'checked' : ''}/></td><td class="name-col"><button class="table-name" data-preview="${a.id}" title="${esc(label(a))}">${esc(label(a))}</button><span class="sub-name" title="${iri(a)}">${a.namespace}:${a.name}</span></td><td>${badge(a.status)}</td><td class="mono">v${a.revision}</td><td class="numeric">${a.props.length}</td>${s.columns.relations ? `<td class="numeric">${a.relations}</td>` : ''}${s.columns.domain ? `<td>${t(a.domain)}</td>` : ''}${s.columns.updated ? `<td class="mono">${a.updated.slice(5, 10)}<span class="sub-name">${a.updated.slice(11)}</span></td>` : ''}<td class="action-col"><button class="btn link" data-detail="${a.id}">${t('crudViewDetail')}</button></td></tr>`).join('')}</tbody></table></div>${!rows.length ? `<div class="crud-empty"><h2>${t('crudNoMatch')}</h2><p>${t('crudNoMatchHint')}</p>${btn('clearFilters', 'reset', 'primary')}</div>` : ''}<footer class="crud-pagination"><span>${rows.length ? (s.page - 1) * s.size + 1 : 0}–${Math.min(s.page * s.size, rows.length)} ${t('crudOf')} ${rows.length} ${t('crudRecords')}</span><label for="page-size">${t('crudPerPage')}</label><select id="page-size">${[5, 10].map((n) => `<option ${s.size === n ? 'selected' : ''}>${n}</option>`).join('')}</select>${btn('previous', 'prev', 'small-btn', s.page === 1 ? 'disabled' : '')}<span>${s.page} / ${Math.max(1, Math.ceil(rows.length / s.size))}</span>${btn('next', 'next', 'small-btn', s.page * s.size >= rows.length ? 'disabled' : '')}</footer>`
  }
  function tablePage() {
    return `<div class="crud-head"><div><h1>${t('entityTypes')}</h1><p>${t('crudDesc')}</p></div><div class="actions">${btn('crudCreate', 'create', 'primary', s.mode === 'readonly' ? 'disabled' : '')}</div></div><div class="crud-list-grid ${s.inspector ? 'has-inspector' : ''}"><section class="crud-panel"><nav class="crud-status">${['', 'draft', 'published'].map((k) => `<button data-status="${k}" class="${s.status === k ? 'active' : ''}">${t(k || 'crudAll')}<span class="crud-count">${entities.filter((a) => !k || a.status === k).length}</span></button>`).join('')}</nav><div class="crud-filters"><label class="crud-search">${icon('search')}<input id="asset-query" placeholder="${t('crudSearch')}" aria-label="${t('crudSearch')}" value="${esc(s.q)}"/>${s.q ? iconBtn('clear', 'clear-query', 'close') : ''}</label><select id="domain" aria-label="${t('domain')}"><option value="">${t('allDomains')}</option>${['business', 'operations', 'procurement'].map((k) => `<option value="${k}" ${s.domain === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>${btn('crudAdvanced', 'advanced', 'ghost', `aria-expanded="${s.advanced}"`)}${s.q || s.domain || s.status ? btn('crudClear', 'reset', 'ghost') : ''}</div>${s.advanced ? `<div class="crud-advanced"><label>${t('namespace')}<select aria-label="${t('namespace')}"><option>org</option></select></label><small>${t('sample')}</small></div>` : ''}${s.q || s.domain ? `<div class="crud-chips"><span>${t('crudApplied')}</span>${s.q ? `<button class="crud-chip" data-action="clear-query">${esc(s.q)} ×</button>` : ''}${s.domain ? `<button class="crud-chip" data-action="clear-domain">${t(s.domain)} ×</button>` : ''}</div>` : ''}${tableControls()}</section>${s.inspector ? inspector() : ''}</div>`
  }
  function inspector() {
    const a = entities.find((x) => x.id === s.inspector)
    return `<aside class="crud-panel crud-inspector"><header><div class="row"><small>${t('crudQuick')}</small>${iconBtn('close', 'close-inspector', 'close')}</div><h2>${esc(label(a))}</h2><span class="mono muted">${a.namespace}:${a.name} · v${a.revision}</span></header><div class="inspector-body">${badge(a.status)}<p>${esc(definition(a))}</p><dl class="crud-kv"><dt>${t('domain')}</dt><dd>${t(a.domain)}</dd><dt>${t('propertyCount')}</dt><dd>${a.props.length}</dd><dt>${t('crudRelations')}</dt><dd>${a.relations}</dd><dt>${t('validation')}</dt><dd>${badge('notRun')}</dd></dl><p class="small">${t('crudInspectHint')}</p></div><footer><button class="btn primary" data-detail="${a.id}">${t('openDetail')}${icon('chevron')}</button></footer></aside>`
  }
  function constraint(p) {
    return `${p.minCount || '0'} … ${p.maxCount || '∞'}`
  }
  function propertyTable() {
    const a = current()
    const rows = a.props
      .map((p, i) => ({ p, i }))
      .filter(({ p }) =>
        [p.name, p.zh, p.en].join(' ').toLowerCase().includes(s.propQuery.toLowerCase()),
      )
    return `<div class="row"><label class="crud-search">${icon('search')}<input id="property-query" value="${esc(s.propQuery)}" aria-label="${t('crudPropertySearch')}" placeholder="${t('crudPropertySearch')}"/></label>${btn('crudAddProperty', 'add-property', 'primary', !writable() ? 'disabled' : '')}</div><div class="crud-table-scroll"><table class="crud-table crud-property-table"><thead><tr><th class="name-col">${t('name')}</th><th style="width:100px">${t('dataType')}</th><th style="width:130px">${t('crudNullable')}</th><th class="constraint-col">${t('crudConstraints')}</th><th class="action-col">${t('action')}</th></tr></thead><tbody>${rows
      .map(
        ({ p, i }) =>
          `<tr class="${s.saved === p.name ? 'saved-row' : ''}" data-property-row="${i}"><td class="name-col"><strong>${esc(label(p))}</strong><span class="sub-name">${p.name}</span></td><td><span class="tag mono">${p.datatype}</span></td><td>${t(p.nullable ? 'crudNullable' : 'crudNotNullable')}</td><td><div class="mono">${constraint(p)}</div><button class="btn link" data-expand="${i}" aria-expanded="${s.expanded === i}">${t(s.expanded === i ? 'crudHideConstraints' : 'crudAllConstraints')}</button></td><td class="action-col"><button class="btn link" data-edit-property="${i}" ${!writable() ? 'disabled' : ''}>${icon('edit')}${t('edit')}</button></td></tr>${
            s.expanded === i
              ? `<tr class="expand-row"><td colspan="5"><div class="crud-expanded">${[
                  ['crudDefault', p.default || '—'],
                  ['crudMinCount', p.minCount || '—'],
                  ['crudMaxCount', p.maxCount || '—'],
                  ['crudMinValue', p.minValue || '—'],
                  ['crudMaxValue', p.maxValue || '—'],
                  ['crudClause', p.clause || '—'],
                ]
                  .map(([k, v]) => `<div><span>${t(k)}</span><strong>${esc(v)}</strong></div>`)
                  .join('')}</div></td></tr>`
              : ''
          }`,
      )
      .join(
        '',
      )}</tbody></table></div>${!rows.length ? `<p class="crud-empty">${t('noResults')}</p>` : ''}`
  }
  function detailPage() {
    const a = current()
    return `<div class="crud-back">${btn('crudBack', 'back', 'link')}<span class="small" style="margin-left:16px">${t('crudReturnHint')}</span></div><div class="crud-head"><div class="crud-detail-title"><div class="asset-avatar">${a.name[0]}</div><div><div class="row"><h1>${esc(label(a))}</h1>${badge(a.status)}</div><p>${a.namespace}:${a.name}</p></div></div><div class="actions">${a.status === 'published' ? btn('newRevision', 'revision', 'primary', s.mode === 'readonly' ? 'disabled' : '') : btn('crudBasicEdit', 'edit-basic', '', s.mode === 'readonly' ? 'disabled' : '')}</div></div>${a.status === 'published' ? `<div class="crud-note">${t('crudFrozen')}</div>` : s.mode === 'readonly' ? `<div class="crud-note crud-readonly">${t('crudReadOnly')}</div>` : ''}<div class="crud-identity-line"><span>${t('version')} <strong>v${a.revision}</strong></span><span>${t('domain')} <strong>${t(a.domain)}</strong></span><span>${t('updated')} ${a.updated}</span><span class="identity">${iri(a)}</span></div><section class="crud-panel crud-detail-panel"><nav class="crud-status">${['overview', 'properties', 'crudRelated'].map((k) => `<button data-tab="${k}" class="${s.tab === k ? 'active' : ''}">${t(k)}${k === 'properties' ? `<span class="crud-count">${a.props.length}</span>` : ''}</button>`).join('')}</nav><div class="crud-detail-body">${s.tab === 'properties' ? propertyTable() : s.tab === 'overview' ? `<div class="crud-overview"><section><h2>${t('crudDefinition')}</h2><p>${esc(definition(a))}</p><div class="divider"></div><h3>${t('crudIdentity')}</h3><p class="mono">${iri(a)}</p><small>${t('crudResourceIdentityHint')}</small></section><section><h3>${t('validation')}</h3><p>${badge('notRun')}</p><p>${t('crudVersionHint')}</p></section></div>` : `<div class="crud-empty"><h2>${t('crudRelated')}</h2><p>${t('crudNoLinks')}</p><small>${t('sample')}</small></div>`}</div></section>`
  }
  function shell(content) {
    return `<div class="crud-bar"><strong>${t('crudReview')}</strong><span class="sample-note">${t('sample')}</span><div class="review-links">${[
      ['table', 'crudTable'],
      ['detail', 'crudDetail'],
      ['form', 'crudForm'],
    ]
      .map(
        ([view, key]) =>
          `<button data-review="${view}" class="${view === s.view ? 'active' : ''}">${t(key)}</button>`,
      )
      .join(
        '',
      )}<a href="index.html#compare">${t('crudOverview')}</a></div><select id="feedback-mode" aria-label="${t('states')}">${[
      ['normal', 'crudNormalMode'],
      ['failure', 'crudSaveFailMode'],
      ['readonly', 'crudReadonlyMode'],
    ]
      .map(([v, k]) => `<option value="${v}" ${s.mode === v ? 'selected' : ''}>${t(k)}</option>`)
      .join(
        '',
      )}</select>${iconBtn('theme', 'theme', 'moon')}${iconBtn('language', 'language', 'globe')}</div><div class="crud-layout"><aside class="crud-nav"><div class="crud-brand"><b>◇</b>${t('product')}</div><small>${t('workspace')}</small>${[
      ['dashboard', 'dashboard'],
      ['assets', 'assets'],
      ['designer', 'designer'],
      ['sources', 'sources'],
      ['mapping', 'mapping'],
      ['runs', 'runs'],
      ['graph', 'graph'],
      ['knowledge', 'knowledge'],
    ]
      .map(
        ([hash, k]) =>
          `<a href="${hash === 'assets' ? 'crud.html#table' : `index.html#${hash}`}" class="${hash === 'assets' ? 'active' : ''}">${t(k)}</a>`,
      )
      .join(
        '',
      )}<a class="nav-bottom" href="index.html#settings">${t('settings')}</a></aside><div class="crud-main-shell"><header class="crud-top"><span>${t('assets')}</span>${icon('chevron')}<span>${t('entityTypes')}</span>${s.view === 'detail' ? `${icon('chevron')}<strong>${esc(label(current()))}</strong>` : ''}<span class="spacer"></span><span>${t(s.mode === 'readonly' ? 'viewer' : 'editor')}</span><div class="avatar">L</div></header><main class="crud-main ${s.view === 'table' ? 'table-view' : ''}" tabindex="-1">${content}</main></div></div>`
  }
  function render() {
    document.documentElement.dataset.theme = s.theme
    document.documentElement.lang = s.lang ? 'en' : 'zh-CN'
    app.innerHTML = shell(s.view === 'table' ? tablePage() : detailPage())
    const all = document.getElementById('select-page')
    if (all) {
      const n = visible().filter((a) => s.checks.has(a.id)).length
      all.indeterminate = n > 0 && n < visible().length
    }
    if (s.modal) renderModal()
  }
  let modalTrigger
  function openModal(kind, index = null) {
    modalTrigger = document.activeElement
    s.modal = { kind, index }
    s.errors = {}
    s.discard = false
    s.failureConsumed = false
    s.saveError = false
    const a = current()
    s.draft =
      kind === 'property'
        ? index === null
          ? property('', '', '')
          : clone(a.props[index])
        : kind === 'create'
          ? { name: '', zh: '', en: '', namespace: 'org' }
          : {
              name: a.name,
              zh: a.zh,
              en: a.en,
              definitionZh: a.definitionZh,
              definitionEn: a.definitionEn,
            }
    s.initial = clone(s.draft)
    renderModal()
  }
  function field(key, title, options = {}) {
    const value = s.draft[key] ?? ''
    const error = s.errors[key]
    const id = `field-${key}`
    const attrs = `id="${id}" name="${key}" data-field="${key}" aria-invalid="${Boolean(error)}" ${error ? `aria-describedby="${id}-error"` : options.help ? `aria-describedby="${id}-help"` : ''} ${options.readonly ? 'readonly' : ''} ${s.busy ? 'disabled' : ''}`
    const input = options.select
      ? `<select ${attrs}>${options.select.map(([v, k]) => `<option value="${v}" ${String(value) === String(v) ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>`
      : options.textarea
        ? `<textarea ${attrs}>${esc(value)}</textarea>`
        : `<input ${attrs} value="${esc(value)}" ${options.numeric ? 'inputmode="numeric"' : ''} ${options.placeholder ? `placeholder="${t(options.placeholder)}"` : ''}/>`
    return `<div class="crud-field ${options.full ? 'full' : ''}"><label for="${id}">${t(title)}${options.required ? '<span class="required">*</span>' : ''}</label>${input}${options.help ? `<small id="${id}-help">${t(options.help)}</small>` : ''}${error ? `<small class="field-error" id="${id}-error">${t(error)}</small>` : ''}</div>`
  }
  const fieldTitles = {
    name: 'crudName',
    zh: 'crudZh',
    en: 'crudEn',
    definitionZh: 'crudDefZh',
    definitionEn: 'crudDefEn',
    datatype: 'dataType',
    nullable: 'crudNullable',
    default: 'crudDefault',
    minCount: 'crudMinCount',
    maxCount: 'crudMaxCount',
    minValue: 'crudMinValue',
    maxValue: 'crudMaxValue',
    dictionary: 'crudDictionary',
    dictionaryVersion: 'crudPinned',
    clause: 'crudClause',
  }
  function formBody() {
    const kind = s.modal.kind
    if (kind === 'create')
      return `<p class="crud-form-tip" style="margin:0 0 20px">${t('crudCreateHint')}</p><div class="crud-fields">${field('name', 'crudName', { required: true, full: true, help: 'crudNameHint' })}${field('namespace', 'namespace', { select: [['org', 'org']], full: true })}${field('zh', 'crudZh', { required: true })}${field('en', 'crudEn')}</div>`
    if (kind === 'basic')
      return `<section><h3>${t('crudIdentity')}</h3>${field('name', 'crudName', { readonly: true, help: 'crudResourceIdentityHint' })}</section><section><h3>${t('crudDefinition')}</h3><div class="crud-fields">${field('zh', 'crudZh', { required: true })}${field('en', 'crudEn')}${field('definitionZh', 'crudDefZh', { textarea: true, full: true })}${field('definitionEn', 'crudDefEn', { textarea: true, full: true })}</div></section>`
    return `<section><h3><i>01</i>${t('crudSection1')}</h3><div class="crud-fields">${field('name', 'crudName', { required: true, readonly: s.modal.index !== null, help: s.modal.index !== null ? 'crudIdentityHint' : 'crudNameHint' })}${field('zh', 'crudZh', { required: true })}${field('definitionZh', 'crudDefZh', { textarea: true, full: true })}</div><details><summary>${t('crudEnglish')}</summary><div class="crud-fields">${field('en', 'crudEn', { full: true })}${field('definitionEn', 'crudDefEn', { textarea: true, full: true })}</div></details></section><section><h3><i>02</i>${t('crudSection2')}</h3><div class="crud-fields">${field('datatype', 'dataType', { required: true, select: ['string', 'integer', 'decimal', 'boolean', 'date', 'anyURI', 'enum'].map((k) => [k, k]) })}${s.draft.datatype !== 'enum' ? field('default', 'crudDefault', { placeholder: 'crudNoDefault' }) : ''}${
      s.draft.datatype === 'enum'
        ? `${field('dictionary', 'crudDictionary', {
            required: true,
            select: [
              ['', 'crudChoose'],
              ['status', 'status'],
            ],
          })}${field('dictionaryVersion', 'crudPinned', {
            required: true,
            help: 'crudPinnedHint',
            select: [
              ['', 'crudChoose'],
              ['1', 'v1'],
              ['2', 'v2'],
            ],
          })}${field('default', 'crudDefault', {
            select: [
              ['', 'crudNoDefault'],
              ['ACTIVE', 'crudActive'],
              ['INACTIVE', 'crudInactive'],
            ],
          })}`
        : ''
    }</div></section><section><h3><i>03</i>${t('crudSection3')}</h3><label class="crud-nullable"><input type="checkbox" data-field="nullable" ${s.draft.nullable ? 'checked' : ''}/>${t('crudNullable')}</label><div class="crud-fields">${field('minCount', 'crudMinCount', { numeric: true, placeholder: 'crudUnbounded' })}${field('maxCount', 'crudMaxCount', { numeric: true, placeholder: 'crudUnbounded' })}${['integer', 'decimal'].includes(s.draft.datatype) ? field('minValue', 'crudMinValue', { placeholder: 'crudUnbounded' }) + field('maxValue', 'crudMaxValue', { placeholder: 'crudUnbounded' }) : ''}</div><p class="crud-form-tip">${t('crudCardinalityHelp')}</p></section><section><h3><i>04</i>${t('crudSection4')}</h3>${field('clause', 'crudClause', { placeholder: 'crudOptional' })}</section>`
  }
  function renderModal() {
    const previous = document.querySelector('.crud-form-body')?.scrollTop || 0
    document.querySelector('dialog')?.remove()
    if (!s.modal) return
    const title =
      s.modal.kind === 'create'
        ? 'crudCreate'
        : s.modal.kind === 'basic'
          ? 'crudBasicEdit'
          : s.modal.index === null
            ? 'crudAddProperty'
            : 'crudEditProperty'
    app.insertAdjacentHTML(
      'beforeend',
      `<dialog class="crud-dialog ${s.modal.kind === 'create' ? 'create-dialog' : ''}" aria-labelledby="drawer-title"><form id="crud-editor" novalidate><header class="crud-drawer-head"><div class="grow"><h2 id="drawer-title">${t(title)}</h2><p>${s.modal.kind === 'create' ? t('sample') : `${esc(label(current()))} · ${current().namespace}:${current().name} · v${current().revision}`}</p></div>${iconBtn('close', 'close-modal', 'close')}</header><div class="crud-form-body">${
        Object.keys(s.errors).length
          ? `<div class="crud-error-summary" tabindex="-1" role="alert"><h3>${t('crudErrorTitle')}</h3>${Object.entries(
              s.errors,
            )
              .map(
                ([k, v]) =>
                  `<button type="button" data-error-field="${k}">${t(fieldTitles[k])}：${t(v)}</button>`,
              )
              .join('')}</div>`
          : ''
      }${s.saveError ? `<div role="alert" class="crud-error-summary">${t('crudSaveFailed')}</div>` : ''}${formBody()}</div>${s.discard ? `<div class="crud-close-check"><span>${t('crudDiscardTitle')}</span>${btn('stay', 'stay', 'small-btn')}${btn('discard', 'discard', 'danger small-btn')}</div>` : ''}<footer class="crud-form-footer"><small id="change-count">${changeCount() ? `${changeCount()} ${t('crudChanges')}` : t('crudNoChanges')}</small>${btn('crudCancel', 'close-modal', '', s.busy ? 'disabled' : '')}<button type="submit" class="btn primary" ${s.busy ? 'disabled' : ''}>${t(s.busy ? 'crudSaving' : 'crudSave')}</button></footer></form></dialog>`,
    )
    const dialog = document.querySelector('dialog')
    dialog.showModal()
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return
      const focusable = [
        ...dialog.querySelectorAll(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary',
        ),
      ].filter((el) => el.getClientRects().length)
      const first = focusable[0],
        last = focusable.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    })
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault()
      requestClose()
    })
    document.querySelector('.crud-form-body').scrollTop = previous
    if (s.busy)
      dialog.querySelectorAll('input,select,textarea,button').forEach((el) => (el.disabled = true))
  }
  function requestClose() {
    if (s.busy) return
    if (changeCount()) {
      s.discard = true
      renderModal()
      document.querySelector('[data-action="stay"]').focus()
    } else closeModal()
  }
  function closeModal() {
    const trigger = modalTrigger
    document.querySelector('dialog')?.close()
    document.querySelector('dialog')?.remove()
    s.modal = null
    s.draft = null
    s.saveError = false
    s.discard = false
    if (trigger?.isConnected) trigger.focus()
  }
  function validate() {
    const d = s.draft
    const errors = {}
    if (!d.zh.trim()) errors.zh = 'crudRequired'
    if (s.modal.kind === 'create' || (s.modal.kind === 'property' && s.modal.index === null)) {
      const existing =
        s.modal.kind === 'create' ? entities.map((a) => a.name) : current().props.map((p) => p.name)
      if (!/^[A-Z][A-Za-z0-9]*$/.test(d.name) || existing.includes(d.name))
        errors.name = 'crudInvalidName'
    }
    if (s.modal.kind === 'property') {
      for (const k of ['minCount', 'maxCount'])
        if (d[k] !== '' && (!/^\d+$/.test(d[k]) || !Number.isSafeInteger(Number(d[k]))))
          errors[k] = 'crudInvalidCount'
      if (
        !errors.maxCount &&
        d.maxCount !== '' &&
        Number(d.maxCount) < Math.max(Number(d.minCount || 0), d.nullable ? 0 : 1)
      )
        errors.maxCount = 'crudCountOrder'
      if (d.datatype === 'enum') {
        if (!d.dictionary) errors.dictionary = 'crudChooseVersion'
        if (!d.dictionaryVersion) errors.dictionaryVersion = 'crudChooseVersion'
      }
    }
    return errors
  }
  async function save() {
    if (s.busy) return
    s.errors = validate()
    s.saveError = false
    if (Object.keys(s.errors).length) {
      renderModal()
      document.querySelector('.crud-error-summary').focus()
      return
    }
    s.busy = true
    renderModal()
    await new Promise((r) => setTimeout(r, 350))
    s.busy = false
    if (s.mode === 'failure' && !s.failureConsumed) {
      s.failureConsumed = true
      s.saveError = true
      renderModal()
      document.querySelector('[role="alert"]').focus()
      return
    }
    const kind = s.modal.kind,
      d = clone(s.draft),
      a = current()
    if (kind === 'property') {
      if (s.modal.index === null) a.props.push(d)
      else a.props[s.modal.index] = d
      s.saved = d.name
      s.tab = 'properties'
      s.propQuery = ''
    } else if (kind === 'basic') {
      Object.assign(a, d)
    } else {
      const id = `sample-${entities.length}`
      entities.unshift({
        ...d,
        id,
        domain: 'business',
        status: 'draft',
        revision: 1,
        relations: 0,
        updated: '2026-12-05 10:00',
        definitionZh: '',
        definitionEn: '',
        props: [],
      })
      s.selected = id
      s.view = 'detail'
      s.tab = 'overview'
      historyIndex++
      history.pushState(stateForHistory(), '', `${location.pathname + location.search}#detail`)
    }
    closeModal()
    render()
    toast('crudSaved')
    document.querySelector('.saved-row')?.scrollIntoView({ block: 'nearest' })
    document.querySelector('.saved-row [data-edit-property]')?.focus({ preventScroll: true })
  }
  function toast(key) {
    document.querySelector('.crud-toast')?.remove()
    app.insertAdjacentHTML('beforeend', `<div class="crud-toast" role="status">${t(key)}</div>`)
    setTimeout(() => document.querySelector('.crud-toast')?.remove(), 3500)
  }
  function resetPage() {
    s.page = 1
    s.checks.clear()
    s.selectedOnly = false
    s.inspector = null
  }
  function inputRender(id) {
    const el = document.getElementById(id),
      pos = el.selectionStart
    render()
    const next = document.getElementById(id)
    next.focus()
    next.setSelectionRange(pos, pos)
  }
  app.addEventListener('input', (e) => {
    const el = e.target
    if (el.id === 'asset-query') {
      s.q = el.value
      resetPage()
      inputRender(el.id)
      syncHistory()
    }
    if (el.id === 'property-query') {
      s.propQuery = el.value
      inputRender(el.id)
    }
    if (el.dataset.field) {
      s.draft[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value
      const counter = document.getElementById('change-count')
      counter.textContent = changeCount()
        ? `${changeCount()} ${t('crudChanges')}`
        : t('crudNoChanges')
    }
  })
  app.addEventListener('change', (e) => {
    const el = e.target
    if (el.id === 'domain') {
      s.domain = el.value
      resetPage()
    } else if (el.id === 'density') s.density = el.value
    else if (el.id === 'page-size') {
      s.size = Number(el.value)
      resetPage()
    } else if (el.id === 'feedback-mode') {
      s.mode = el.value
    } else if (el.dataset.column) {
      s.columns[el.dataset.column] = el.checked
    } else if (el.dataset.check) {
      if (el.checked) {
        s.checks.add(el.dataset.check)
      } else {
        s.checks.delete(el.dataset.check)
      }
    } else if (el.id === 'select-page') {
      visible().forEach((a) => (el.checked ? s.checks.add(a.id) : s.checks.delete(a.id)))
    } else if (el.dataset.field) {
      s.draft[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value
      if (el.dataset.field === 'datatype') {
        s.draft.default = ''
        s.draft.minValue = ''
        s.draft.maxValue = ''
        s.errors = {}
        renderModal()
        document.getElementById('field-datatype').focus()
      }
      return
    } else return
    render()
    syncHistory()
  })
  app.addEventListener('click', (e) => {
    const el = e.target.closest('button')
    if (!el || el.disabled) return
    if (el.hasAttribute('data-status')) {
      s.status = el.dataset.status
      resetPage()
      render()
      syncHistory()
      return
    }
    if (el.dataset.preview) {
      s.inspector = el.dataset.preview
      render()
      return
    }
    if (el.dataset.detail) {
      s.tab = 'properties'
      navigate('detail', el.dataset.detail)
      return
    }
    if (el.dataset.tab) {
      s.tab = el.dataset.tab
      render()
      syncHistory()
      return
    }
    if (el.dataset.review) {
      if (el.dataset.review === 'form') {
        s.selected = 'department'
        s.tab = 'properties'
        navigate('detail')
        openModal('property', 0)
      } else navigate(el.dataset.review)
      return
    }
    if (el.dataset.expand !== undefined) {
      s.expanded = s.expanded === Number(el.dataset.expand) ? null : Number(el.dataset.expand)
      render()
      return
    }
    if (el.dataset.editProperty !== undefined) {
      if (writable()) openModal('property', Number(el.dataset.editProperty))
      return
    }
    if (el.dataset.errorField) {
      const target = document.getElementById(`field-${el.dataset.errorField}`)
      target?.focus()
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    const action = el.dataset.action
    if (action === 'create') {
      if (s.mode !== 'readonly') {
        s.saveError = false
        openModal('create')
      }
      return
    }
    if (action === 'edit-basic') {
      if (writable()) openModal('basic')
      return
    }
    if (action === 'add-property') {
      if (writable()) openModal('property')
      return
    }
    if (action === 'close-modal') {
      requestClose()
      return
    }
    if (action === 'stay') {
      pendingHistoryDelta = null
      s.discard = false
      renderModal()
      return
    }
    if (action === 'discard') {
      const delta = pendingHistoryDelta
      pendingHistoryDelta = null
      closeModal()
      if (delta !== null) history.go(delta)
      return
    }
    if (action === 'back') {
      navigate('table')
      return
    }
    if (action === 'revision' && s.mode !== 'readonly') {
      const copy = clone(current())
      copy.id = `revision-${entities.length}`
      copy.status = 'draft'
      copy.revision++
      entities.unshift(copy)
      navigate('detail', copy.id)
      return
    }
    if (action === 'theme') s.theme = s.theme === 'light' ? 'dark' : 'light'
    else if (action === 'language') s.lang = 1 - s.lang
    else if (action === 'advanced') s.advanced = !s.advanced
    else if (action === 'close-inspector') s.inspector = null
    else if (action === 'reset') {
      s.q = ''
      s.status = ''
      s.domain = ''
      resetPage()
    } else if (action === 'clear-query') {
      s.q = ''
      resetPage()
    } else if (action === 'clear-domain') {
      s.domain = ''
      resetPage()
    } else if (action === 'clear-selection') {
      s.checks.clear()
      s.selectedOnly = false
    } else if (action === 'selected-only') {
      s.selectedOnly = !s.selectedOnly
      s.page = 1
    } else if (action === 'prev') {
      s.page--
      s.checks.clear()
      s.inspector = null
    } else if (action === 'next') {
      s.page++
      s.checks.clear()
      s.inspector = null
    } else return
    render()
    syncHistory()
  })
  app.addEventListener('submit', (e) => {
    if (e.target.id === 'crud-editor') {
      e.preventDefault()
      save()
    }
  })
  window.addEventListener('popstate', (e) => {
    if (restoringHistory) {
      restoringHistory = false
      return
    }
    const targetIndex = e.state?.crudIndex
    if (changeCount() && Number.isInteger(targetIndex)) {
      pendingHistoryDelta = targetIndex - historyIndex
      restoringHistory = true
      history.go(-pendingHistoryDelta)
      requestClose()
      return
    }
    if (s.modal) closeModal()
    if (e.state) Object.assign(s, e.state)
    else s.view = location.hash === '#table' ? 'table' : 'detail'
    historyIndex = targetIndex ?? historyIndex
    render()
    document.querySelector('.crud-main').scrollTop = e.state?.scroll || 0
  })
  window.addEventListener('beforeunload', (e) => {
    if (changeCount()) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
  render()
  syncHistory()
  if (location.hash === '#form') openModal('property', 0)
})()
