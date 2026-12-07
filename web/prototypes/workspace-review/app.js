/* Standalone design prototype. No production imports, network, credentials or writes. */
;(() => {
  const params = new URLSearchParams(location.search)
  const state = {
    page: location.hash.slice(1) || 'dashboard',
    lang: params.get('lang') === 'en' ? 1 : 0,
    theme: params.get('theme') || 'light',
    direction: params.get('direction') || 'A',
    scenario: 'normal',
    selected: 'people',
    query: '',
    status: '',
    domain: '',
    checks: new Set(),
    sort: false,
    collapsed: false,
    resources: true,
    inspector: true,
    tab: 'overview',
    step: 3,
    mappingTab: 'entityStep',
    mappingView: 'tableMode',
    dirty: false,
    graphRun: 0,
    graphNode: 'people',
    graphTab: 'details',
    layout: 'network',
    zoom: 1,
    panX: 0,
    panY: 0,
    run: 0,
    runTab: 'overview',
    knowledgeQuery: '',
    document: 0,
    searchText: '',
    sourceTab: 'connections',
    settingsTab: 'users',
    assetTab: 'entityTypes',
    governanceTab: 'rules',
    modal: null,
    pendingPage: '',
    toast: '',
    extraAssets: [],
    formDraft: {},
  }
  const app = document.getElementById('app')
  const t = (key) => (window.reviewMessages[key] || [key, key])[state.lang]
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  const icons = {
    dashboard: 'M3 3h7v7H3z M14 3h7v5h-7z M3 14h7v7H3z M14 12h7v9h-7z',
    assets: 'm12 3 9 5-9 5-9-5 9-5Z M3 12l9 5 9-5 M3 16l9 5 9-5',
    designer: 'M4 4h6v6H4z M14 14h6v6h-6z M14 4h6v6h-6z M7 10v7h7 M10 7h4',
    sources: 'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6 M4 12c0 4 16 4 16 0',
    mapping: 'M3 6h6v5H3z M15 13h6v5h-6z M9 8h4v8h2 M15 5h6 M18 2v6 M3 17h6',
    runs: 'm9 5 10 7-10 7V5Z M4 5v14',
    graph:
      'M9 8l6 7 M8 16l8-8 M6 8V16 M18 8v8 M8 6h8 M8 18h8 M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    knowledge: 'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3V4Z M12 6v15',
    governance: 'm12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z m-4 9 3 3 5-6',
    settings:
      'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M10 3h4l1 3 3 1 3 3v4l-3 1-1 3-3 3h-4l-1-3-3-1-3-3v-4l3-1 1-3 3-3Z',
    search: 'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    chevron: 'm9 5 7 7-7 7',
    arrow: 'M4 12h16 m-6-6 6 6-6 6',
    back: 'M20 12H4 m6-6-6 6 6 6',
    plus: 'M12 5v14 M5 12h14',
    minus: 'M5 12h14',
    close: 'm6 6 12 12 M18 6 6 18',
    check: 'm5 12 4 4L19 6',
    info: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
    sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
    globe: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20 M2 12h20 M12 2c-5 5-5 15 0 20 5-5 5-15 0-20',
    filter: 'M3 4h18l-7 8v7l-4 2v-9L3 4Z',
    panel: 'M3 4h18v16H3z M9 4v16',
    focus: 'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',
    save: 'M4 3h13l4 4v14H3V3z M7 3v6h9V3 M7 21v-8h10v8',
    document: 'M5 3h9l5 5v13H5V3Z M14 3v6h5 M8 13h8 M8 17h6',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',
    warning: 'm12 3 10 18H2L12 3Z M12 9v5 M12 17h.01',
    clock: 'M12 7v5l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    user: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8 M4 21v-3a8 6 0 0 1 16 0v3',
    sort: 'M8 4v16 m-4-4 4 4 4-4 M16 20V4 m-4 4 4-4 4 4',
    refresh: 'M20 7v5h-5 M4 17v-5h5 M5 8a8 8 0 0 1 14-2l1 6 M4 12l1 6a8 8 0 0 0 14-2',
  }
  const ico = (name) =>
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name] || icons.document}"/></svg>`
  const button = (key, action, style = '', icon = '', extra = '') =>
    `<button type="button" class="btn ${style}" data-action="${action}" ${extra}>${icon ? ico(icon) : ''}${t(key)}</button>`
  const iconButton = (key, action, icon) =>
    `<button type="button" class="btn ghost icon-only" aria-label="${t(key)}" title="${t(key)}" data-action="${action}">${ico(icon)}</button>`
  const badge = (key) => `<span class="badge ${key}">${t(key)}</span>`
  const pages = [
    'dashboard',
    'assets',
    'designer',
    'sources',
    'mapping',
    'runs',
    'graph',
    'knowledge',
    'governance',
    'settings',
  ]
  const moduleTabs = {
    assets: ['entityTypes', 'relations', 'namespaces', 'domains', 'dictionary', 'templates'],
    'asset-detail': ['entityTypes', 'relations', 'namespaces', 'domains'],
    designer: ['designer', 'validation'],
    sources: ['connections', 'catalog', 'sampleTab'],
    mapping: ['mapping', 'tasks'],
    runs: ['executions', 'tasks'],
    graph: ['graph', 'entityList', 'evidence'],
    knowledge: ['search', 'documents'],
    governance: ['rules', 'clauses', 'reports', 'exchange'],
    settings: ['users', 'roles', 'audit', 'aiModels', 'profile'],
  }
  const assets = [
    {
      id: 'people',
      iri: 'Person',
      domain: 'business',
      status: 'published',
      version: 'v1.2.0',
      properties: 8,
      date: '12-04 16:40',
    },
    {
      id: 'organization',
      iri: 'Organization',
      domain: 'business',
      status: 'published',
      version: 'v1.2.0',
      properties: 6,
      date: '12-04 15:12',
    },
    {
      id: 'department',
      iri: 'Department',
      domain: 'business',
      status: 'draft',
      version: 'v1.3.0',
      properties: 5,
      date: '12-04 14:08',
    },
    {
      id: 'project',
      iri: 'Project',
      domain: 'operations',
      status: 'published',
      version: 'v1.1.0',
      properties: 12,
      date: '12-03 11:26',
    },
    {
      id: 'contract',
      iri: 'Contract',
      domain: 'procurement',
      status: 'draft',
      version: 'v0.4.0',
      properties: 9,
      date: '12-03 10:15',
    },
    {
      id: 'document',
      iri: 'Document',
      domain: 'operations',
      status: 'published',
      version: 'v1.0.0',
      properties: 7,
      date: '12-02 09:30',
    },
    {
      id: 'address',
      iri: 'Address',
      domain: 'business',
      status: 'published',
      version: 'v1.0.0',
      properties: 4,
      date: '12-01 16:22',
    },
    {
      id: 'supplier',
      iri: 'Supplier',
      domain: 'procurement',
      status: 'draft',
      version: 'v0.2.0',
      properties: 6,
      date: '12-01 10:08',
    },
  ]
  const propertySchemas = {
    people: [
      ['personId', 'person_id', 'string', true],
      ['personName', 'name', 'string', true],
      ['email', 'email', 'string', false],
      ['joinedAt', 'joined_at', 'date', false],
    ],
    organization: [
      ['organizationId', 'organization_id', 'string', true],
      ['name', 'name', 'string', true],
      ['description', 'description', 'string', false],
    ],
    department: [
      ['departmentId', 'department_id', 'string', true],
      ['name', 'name', 'string', true],
      ['description', 'description', 'string', false],
    ],
    project: [
      ['projectId', 'project_id', 'string', true],
      ['name', 'name', 'string', true],
      ['startedAt', 'started_at', 'date', false],
    ],
    contract: [
      ['contractId', 'contract_id', 'string', true],
      ['name', 'name', 'string', true],
      ['signedAt', 'signed_at', 'date', false],
    ],
    document: [
      ['documentId', 'document_id', 'string', true],
      ['name', 'title', 'string', true],
      ['fileType', 'file_type', 'string', false],
    ],
    address: [
      ['addressId', 'address_id', 'string', true],
      ['street', 'street', 'string', true],
      ['postalCode', 'postal_code', 'string', false],
    ],
    supplier: [
      ['supplierId', 'supplier_id', 'string', true],
      ['name', 'name', 'string', true],
      ['email', 'email', 'string', false],
    ],
  }
  const propertiesFor = (a) => propertySchemas[a.schemaId || a.id] || []
  assets.forEach((a) => {
    a.properties = propertiesFor(a).length
  })
  const assetName = (a) => a.label || t(a.id)
  const assetDesc = (a) =>
    a.id.startsWith('sample-')
      ? t('createHint')
      : t(a.id === 'people' ? 'personDesc' : `${a.id}Desc`)
  const currentAsset = () =>
    [...assets, ...state.extraAssets].find((a) => a.id === state.selected) || assets[0]
  const activePage = () => (state.page === 'asset-detail' ? 'assets' : state.page)
  const isCanvas = () => ['designer', 'graph'].includes(state.page)
  const readonly = () => state.scenario === 'readonly'
  const heading = (title, desc, actions = '') =>
    `<div class="page-heading"><div><h1>${t(title)}</h1>${desc ? `<p>${t(desc)}</p>` : ''}</div><div class="page-actions">${actions}</div></div>`
  const notice = (key, warn = false) =>
    `<div class="notice ${warn ? 'warn' : ''}">${ico(warn ? 'warning' : 'info')}<span>${t(key)}</span></div>`
  const nav = () =>
    pages
      .map(
        (p) =>
          `<button class="navlink ${activePage() === p ? 'active' : ''}" data-page="${p}" ${activePage() === p ? 'aria-current="page"' : ''} title="${t(p)}">${ico(p)}<span>${t(p)}</span></button>`,
      )
      .join('')
  const review = () =>
    `<div class="reviewbar"><strong>${t('review')}</strong><span class="sample-label">${t('sample')}</span><span class="spacer"></span><select id="direction" aria-label="${t('compare')}"><option value="A" ${state.direction === 'A' ? 'selected' : ''}>${t('directionA')}</option><option value="B" ${state.direction === 'B' ? 'selected' : ''}>${t('directionB')}</option></select>${button('compare', 'compare', 'ghost')}<label class="scenario-label" for="scenario">${t('scenario')}</label><select id="scenario">${['normal', 'loading', 'empty', 'noResults', 'error', 'readonly', 'forbidden', 'unsaved'].map((s) => `<option value="${s}" ${state.scenario === s ? 'selected' : ''}>${t(s)}</option>`).join('')}</select>${iconButton('theme', 'theme', state.theme === 'light' ? 'moon' : 'sun')}${iconButton('language', 'language', 'globe')}</div>`
  function shell(content) {
    const collapsed = state.collapsed || isCanvas()
    const mt = moduleTabs[state.page]
    const selectedTab =
      state.page === 'assets'
        ? state.assetTab
        : state.page === 'sources'
          ? state.sourceTab
          : state.page === 'settings'
            ? state.settingsTab
            : state.page === 'governance'
              ? state.governanceTab
              : mt?.[0]
    return `<a class="skip-link" href="#main" data-action="skip">${t('prototype')}</a>${review()}<div class="app-shell ${collapsed ? 'collapsed' : ''}">
    <aside class="sider"><div class="brand"><div class="brandmark">${ico('assets')}</div><span>${t('product')}</span></div><div class="nav-group-label">${t('navigationGroup')}</div><nav class="navlinks" aria-label="${t('product')}">${nav()}</nav><div class="sider-bottom"><div class="avatar">L</div><div class="user-info grow"><strong class="small">${t('admin')}</strong><div class="small">${t('sample').split(' · ')[0]}</div></div>${iconButton(collapsed ? 'expand' : 'collapse', 'collapse', 'panel')}</div></aside>
    <div class="main-shell"><header class="topbar">${state.direction === 'B' ? `<div class="brandmark">${ico('assets')}</div><strong>${t('product')}</strong>` : `<span>${t('product')}</span>`}${ico('chevron')}<span class="crumb">${t(activePage())}</span>${state.page === 'asset-detail' ? `${ico('chevron')}<span class="crumb">${assetName(currentAsset())}</span>` : ''}<span class="spacer"></span><button class="btn ghost quick" data-action="quick-search">${ico('search')}<span>${t('quickSearch')}</span><kbd>⌘ K</kbd></button><button class="btn ghost small-btn" data-page="states">${t('states')}</button><div class="avatar">L</div></header>
    ${state.direction === 'B' ? `<nav class="flow-nav">${pages.map((p) => `<button data-page="${p}" class="${activePage() === p ? 'active' : ''}">${ico(p)}${t(p)}</button>`).join('')}</nav>` : ''}
    ${mt && !isCanvas() ? `<nav class="tabs module-tabs" aria-label="${t('workspace')}">${mt.map((k) => `<button class="${selectedTab === k ? 'active' : ''}" data-tab="${k}">${t(k)}</button>`).join('')}</nav>` : ''}
    <main id="main" tabindex="-1" class="content ${isCanvas() ? 'canvas-page' : ''} ${state.page === 'mapping' ? 'mapping-page' : ''}">${content}</main></div></div>`
  }
  function stateView(which = state.scenario) {
    const iconsFor = {
      loading: 'clock',
      empty: 'assets',
      noResults: 'search',
      error: 'warning',
      forbidden: 'lock',
    }
    return `<div class="panel state-center" data-state="${which}">${ico(iconsFor[which])}<h2>${t(which)}</h2><p>${t(`${which}Hint`)}</p>${which === 'loading' ? '<div class="skeleton"></div><div class="skeleton" style="width:45%"></div>' : which === 'forbidden' ? button('dashboard', 'home', 'primary') : button(which === 'error' ? 'retry' : which === 'noResults' ? 'clearFilters' : 'recover', 'recover', 'primary')}</div>`
  }
  function dashboard() {
    return `${heading(
      'welcome',
      'welcomeDesc',
      `<span class="small">${t('date')}</span>${button('createOntology', 'go-designer', 'primary', 'plus')}`,
    )}
    <div class="statline">${[
      ['entityTypes', 24],
      ['relations', 18],
      ['designer', 4],
      ['sources', 3],
    ]
      .map(
        ([label, value]) =>
          `<div class="stat"><span>${t(label)}</span><strong class="numeric">${value}</strong></div>`,
      )
      .join('')}</div>
    <div class="dashboard-grid"><div class="stack"><section class="panel"><div class="panel-heading"><h2>${t('inProgress')}</h2>${badge('draft')}</div>
    ${[
      ['designer', 'ontologyName', 'v1.3.0', '12-04 14:08'],
      ['mapping', 'mappingName', 'v0.4.0', '12-04 11:26'],
    ]
      .map(
        ([p, name, v, date]) =>
          `<div class="work-row"><div class="object-icon">${ico(p)}</div><div class="grow"><h3>${t(name)}</h3><small>${t('workspace')} · ${v} · ${date}</small></div>${button('continueEdit', `go-${p}`, '', 'arrow')}</div>`,
      )
      .join('')}</section>
    <section class="panel"><div class="panel-heading"><h2>${t('pipeline')}</h2><span class="small">${t('countsNote')}</span></div><div class="pipeline">${['assets', 'designer', 'sources', 'mapping', 'runs', 'graph'].map((p) => `<button class="pipe-step" data-page="${p}"><span class="pipe-dot">${ico(p)}</span>${t(p)}</button>`).join('')}</div></section>
    <section class="panel"><div class="panel-heading"><h2>${t('recentRuns')}</h2>${button('viewAll', 'go-runs', 'link')}</div>${runTable(true)}</section></div>
    <aside class="stack dashboard-secondary"><section class="panel"><div class="panel-heading"><h2>${t('attention')}</h2>${ico('warning')}</div>${[
      ['draftCount', 'assets', 'draft'],
      ['quarantineCount', 'runs', 'notRun'],
    ]
      .map(
        ([title, p, status]) =>
          `<div class="issue">${ico('warning')}<div class="grow"><h3>${t(title)}</h3><small>${t(status)}</small>${button('checkIssues', `go-${p}`, 'link')}</div></div>`,
      )
      .join('')}</section>
    <section class="panel"><div class="panel-heading"><h2>${t('currentResult')}</h2></div><div class="object-banner">${ico('graph')}<div><strong>${t('ontologyName')}</strong><div class="small mono">RUN-20261204-008</div></div></div><dl class="kv"><dt>${t('entity')}</dt><dd>248</dd><dt>${t('relation')}</dt><dd>412</dd><dt>${t('version')}</dt><dd>v1.2.0</dd></dl><div class="inspect-foot">${button('openGraph', 'go-graph', 'primary', 'graph')}</div></section></aside></div>`
  }
  function assetInspector(a = currentAsset()) {
    return `<aside class="panel inspect-panel"><div class="inspect-head"><div class="row between"><div class="object-icon">${ico('assets')}</div>${iconButton('close', 'close-inspector', 'close')}</div>${badge(a.status)}<h2>${assetName(a)}</h2><span class="mono muted">org:${esc(a.iri)}</span><p>${assetDesc(a)}</p></div><dl class="kv"><dt>${t('domain')}</dt><dd>${t(a.domain)}</dd><dt>${t('version')}</dt><dd>${a.version}</dd><dt>${t('propertyCount')}</dt><dd>${a.properties}</dd><dt>${t('namespace')}</dt><dd class="mono">org</dd><dt>${t('validation')}</dt><dd>${badge('notRun')}</dd></dl><div class="inspect-foot">${button('openDetail', 'open-detail', 'primary', 'arrow')}</div></aside>`
  }
  function assetRows() {
    let rows = [...assets, ...state.extraAssets].filter(
      (a) =>
        `${assetName(a)} ${a.iri}`.toLowerCase().includes(state.query.toLowerCase()) &&
        (!state.status || a.status === state.status) &&
        (!state.domain || a.domain === state.domain),
    )
    if (state.sort) rows = rows.slice().reverse()
    return rows
  }
  function assetsPage() {
    if (state.assetTab !== 'entityTypes') return genericAssets()
    const rows = assetRows()
    return `${heading(
      'entityTypes',
      'entityDesc',
      button('newEntity', 'new-asset', 'primary', 'plus', readonly() ? 'disabled' : ''),
    )}${readonly() ? notice('frozenHint') : ''}
    <div class="list-layout ${state.inspector ? '' : 'no-inspector'}">
    ${state.direction === 'B' ? `<aside class="panel context-filter"><h3>${t('filters')}</h3><div class="searchbox">${ico('search')}<input data-input="asset-search" value="${esc(state.query)}" placeholder="${t('searchAssets')}" aria-label="${t('searchAssets')}"/></div><h3>${t('domain')}</h3>${['business', 'operations', 'procurement'].map((d) => `<label><input type="radio" name="domain" value="${d}" ${state.domain === d ? 'checked' : ''}/>${t(d)}</label>`).join('')}<div class="divider"></div><h3>${t('status')}</h3>${['published', 'draft'].map((s) => `<label><input type="radio" name="status" value="${s}" ${state.status === s ? 'checked' : ''}/>${t(s)}</label>`).join('')}${button('clearFilters', 'clear-filters', 'link')}</aside>` : ''}
    <section class="panel"><div class="filterbar"><div class="searchbox">${ico('search')}<input data-input="asset-search" value="${esc(state.query)}" placeholder="${t('searchAssets')}" aria-label="${t('searchAssets')}"/></div><select id="asset-domain" aria-label="${t('domain')}"><option value="">${t('allDomains')}</option>${['business', 'operations', 'procurement'].map((d) => `<option value="${d}" ${state.domain === d ? 'selected' : ''}>${t(d)}</option>`).join('')}</select><select id="asset-status" aria-label="${t('status')}"><option value="">${t('allStates')}</option>${['published', 'draft'].map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${t(s)}</option>`).join('')}</select><span class="spacer"></span>${state.query || state.domain || state.status ? button('clear', 'clear-filters', 'ghost') : ''}${iconButton('inspector', 'toggle-inspector', 'panel')}</div>
    ${state.checks.size ? `<div class="selectionbar">${t('selected')} ${state.checks.size} ${t('items')}<span class="spacer"></span>${button('clear', 'clear-selection', 'ghost')}<span>${t('noDelete')}</span></div>` : ''}
    ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th class="checkcell"><input type="checkbox" data-action="check-all" aria-label="${t('selected')}" ${rows.every((a) => state.checks.has(a.id)) ? 'checked' : ''}/></th><th>${button('name', 'sort', 'ghost', 'sort')}</th><th>${t('status')}</th><th>${t('version')}</th><th class="optional-column">${t('domain')}</th><th>${t('action')}</th></tr></thead><tbody>${rows.map((a) => `<tr class="${state.selected === a.id ? 'selected-row' : ''}" data-row="${a.id}"><td class="checkcell"><input type="checkbox" data-check="${a.id}" aria-label="${t('selected')} ${assetName(a)}" ${state.checks.has(a.id) ? 'checked' : ''}/></td><td class="namecell"><button class="btn link" data-asset="${a.id}"><span><strong>${assetName(a)}</strong><small class="mono">org:${a.iri}</small></span></button></td><td>${badge(a.status)}</td><td class="mono">${a.version}</td><td class="optional-column">${t(a.domain)}</td><td><button class="btn ghost small-btn" data-detail="${a.id}">${t('inspect')}${ico('chevron')}</button></td></tr>`).join('')}</tbody></table></div><div class="table-footer"><span>${rows.length} ${t('count')}</span><div class="row"><button class="btn small-btn" disabled>${ico('back')}</button><span>1 / 1</span><button class="btn small-btn" disabled>${ico('arrow')}</button></div></div>` : stateView('noResults')}</section>${state.inspector ? assetInspector() : ''}</div>`
  }
  function genericAssets() {
    const entries =
      state.assetTab === 'relations'
        ? ['belongs', 'participates', 'worksFor', 'contains']
        : state.assetTab === 'domains'
          ? ['business', 'operations', 'procurement']
          : state.assetTab === 'namespaces'
            ? ['org', 'project', 'schema']
            : state.assetTab === 'dictionary'
              ? ['status', 'domain']
              : ['ontologyName', 'mappingName']
    return `${heading(
      state.assetTab,
      'entityDesc',
    )}<section class="panel"><div class="filterbar"><span>${t('sample')}</span><span class="spacer"></span>${button('entityTypes', 'entity-types', 'link')}</div><table class="table"><thead><tr><th>${t('name')}</th><th>${t('status')}</th><th>${t('version')}</th></tr></thead><tbody>${entries.map((key, i) => `<tr><td><strong>${t(key)}</strong></td><td>${badge(i === 2 ? 'draft' : 'published')}</td><td class="mono">v1.${i}.0</td></tr>`).join('')}</tbody></table></section>`
  }
  function assetDetail() {
    const a = currentAsset()
    const related = edges.filter(([from, to]) => [from, to].includes(a.schemaId || a.id))
    const referenceContent = related.length
      ? related
          .map(
            ([from, to, key]) =>
              `<div class="row">${ico('graph')}<div><strong>${t(key)}</strong><div class="small">${t(from)} → ${t(to)}</div></div><span class="spacer"></span>${button('relationAssets', 'relation-assets', 'link', 'arrow')}</div>`,
          )
          .join('')
      : `<p>${t('noReferences')}</p>`
    return `<div class="page-heading"><div class="stack"><div>${button('backList', 'back-assets', 'link', 'back')}</div><div class="detail-title"><div class="object-icon">${ico('assets')}</div><div><h1>${assetName(a)}</h1><span class="mono muted">org:${a.iri} · ${a.version}</span></div>${badge(a.status)}</div></div><div class="page-actions">${state.dirty ? badge('unsaved') : ''}${button(a.status === 'published' ? 'newRevision' : 'edit', a.status === 'published' ? 'new-revision' : 'edit-asset', '', '', readonly() ? 'disabled' : '')}</div></div>${a.status === 'published' ? notice('frozenHint') : ''}
    <div class="detail-grid"><div class="panel"><nav class="tabs module-tabs">${['overview', 'properties', 'references', 'versions'].map((k) => `<button data-detail-tab="${k}" class="${state.tab === k ? 'active' : ''}">${t(k)}</button>`).join('')}</nav>
    ${state.tab === 'overview' ? `<div class="panel-body"><h2>${t('basic')}</h2><dl class="kv"><dt>${t('identifier')}</dt><dd class="mono">org:${a.iri}</dd><dt>${t('domain')}</dt><dd>${t(a.domain)}</dd><dt>${t('description')}</dt><dd>${assetDesc(a)}</dd><dt>${t('updated')}</dt><dd>2026-${a.date}</dd></dl></div><div class="panel-heading"><h2>${t('properties')}</h2><span class="small">${a.properties} ${t('items')}</span></div>${propertiesTable()}` : state.tab === 'properties' ? propertiesTable() : state.tab === 'references' ? `<div class="panel-body stack">${referenceContent}</div>` : `<div class="panel-body"><div class="timeline-item"><span class="mono">${a.version}</span>${badge(a.status)}<span class="muted">2026-${a.date}</span></div></div>`}</div>
    <aside class="stack"><section class="panel"><div class="panel-heading"><h2>${t('validation')}</h2>${badge('notRun')}</div><div class="panel-body">${notice('validationHint')}<p class="small">${t('mockValidation')}</p></div></section><section class="panel"><div class="panel-heading"><h2>${t('references')}</h2></div><div class="panel-body stack"><strong>${t('ontologyName')}</strong><span class="mono muted">v1.2.0</span>${button('designer', 'go-designer', 'link', 'arrow')}</div></section></aside></div>`
  }
  function propertiesTable() {
    const properties = propertiesFor(currentAsset())
    if (!properties.length) return `<div class="panel-body">${t('noProperties')}</div>`
    return `<div class="table-wrap"><table class="table"><thead><tr><th>${t('name')}</th><th>${t('identifier')}</th><th>${t('dataType')}</th><th>${t('required')}</th></tr></thead><tbody>${properties
      .map(
        ([k, id, type, req]) =>
          `<tr><td>${t(k)}</td><td class="mono">${id}</td><td class="mono">${type}</td><td>${t(req ? 'true' : 'false')}</td></tr>`,
      )
      .join('')}</tbody></table></div>`
  }
  const nodes = [
    { id: 'people', sample: 'personSample', x: 340, y: 225, sub: 'Person · P-001', symbol: 'P' },
    {
      id: 'organization',
      sample: 'orgSample',
      x: 340,
      y: 65,
      sub: 'Organization · O-001',
      symbol: 'O',
    },
    {
      id: 'department',
      sample: 'deptSample',
      x: 90,
      y: 180,
      sub: 'Department · D-001',
      symbol: 'D',
    },
    {
      id: 'project',
      sample: 'projectSample',
      x: 590,
      y: 180,
      sub: 'Project · PJ-001',
      symbol: 'P',
    },
    {
      id: 'contract',
      sample: 'contractSample',
      x: 590,
      y: 380,
      sub: 'Contract · C-001',
      symbol: 'C',
    },
    {
      id: 'document',
      sample: 'documentSample',
      x: 340,
      y: 425,
      sub: 'Document · DOC-001',
      symbol: 'D',
    },
    {
      id: 'supplier',
      sample: 'supplierSample',
      x: 90,
      y: 380,
      sub: 'Supplier · S-001',
      symbol: 'S',
    },
  ]
  const edges = [
    ['people', 'organization', 'worksFor'],
    ['people', 'department', 'belongs'],
    ['people', 'project', 'participates'],
    ['organization', 'department', 'contains'],
    ['project', 'contract', 'signs'],
    ['project', 'document', 'archived'],
    ['supplier', 'contract', 'signs'],
  ]
  function graphSvg(designer = false) {
    const positions = nodes.map((n, i) => ({
      ...n,
      ...(state.layout === 'tree'
        ? {
            x: i === 0 ? 340 : 90 + ((i - 1) % 3) * 250,
            y: i === 0 ? 70 : 220 + Math.floor((i - 1) / 3) * 170,
          }
        : {}),
    }))
    const find = (id) => positions.find((n) => n.id === id)
    const endpoint = (from, to) => {
      const dx = to.x - from.x,
        dy = to.y - from.y
      const scale = 1 / Math.max(Math.abs(dx) / 86, Math.abs(dy) / 38)
      return [from.x + 82 + dx * scale, from.y + 34 + dy * scale]
    }
    return `<svg class="canvas-svg" viewBox="0 0 820 560" role="group" aria-label="${t(designer ? 'designer' : 'graph')}"><defs><marker id="edge-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="var(--muted)"/></marker></defs><g class="viewport" transform="translate(${state.panX} ${state.panY}) translate(410 280) scale(${state.zoom}) translate(-410 -280)">
    ${edges
      .map(([a, b, label], i) => {
        const na = find(a),
          nb = find(b),
          mx = (na.x + nb.x) / 2 + 80,
          my = (na.y + nb.y) / 2 + 30
        const start = endpoint(na, nb),
          end = endpoint(nb, na)
        return `<g class="edge" data-edge="${i}" tabindex="0" role="button" aria-label="${t(label)} R-${i + 1}"><path class="graph-edge ${state.graphNode === `edge${i}` ? 'selected' : ''}" marker-end="url(#edge-arrow)" d="M${start[0]} ${start[1]} L${end[0]} ${end[1]}"/><path class="edge-hit" d="M${na.x + 80} ${na.y + 32} L${nb.x + 80} ${nb.y + 32}"/><text class="edge-label" x="${mx}" y="${my - 9}" text-anchor="middle">${t(label)}</text></g>`
      })
      .join('')}
    ${positions.map((n) => `<g class="graph-node ${state.graphNode === n.id ? 'selected' : ''}" transform="translate(${n.x} ${n.y})" data-node="${n.id}" tabindex="0" role="button" aria-label="${t(designer ? n.id : n.sample)}"><title>${t(designer ? n.id : n.sample)}</title><rect width="164" height="68"/><circle cx="25" cy="26" r="12"/><text class="node-symbol" x="25" y="31" text-anchor="middle">${n.symbol}</text><text class="node-name" x="44" y="29">${esc(t(designer ? n.id : n.sample).length > 16 ? `${t(designer ? n.id : n.sample).slice(0, 15)}…` : t(designer ? n.id : n.sample))}</text><text class="node-sub" x="16" y="53">${designer ? `org:${n.sub.split(' · ')[0]}` : n.sub}</text></g>`).join('')}</g></svg>`
  }
  function evidenceRecord(node, edgeIndex) {
    const tables = {
      people: ['person', '001'],
      organization: ['organization', 'O-001'],
      department: ['department', 'D-001'],
      project: ['project', 'PJ-001'],
      contract: ['contract', 'C-001'],
      document: ['document', 'DOC-001'],
      supplier: ['supplier', 'S-001'],
    }
    const edgeRows = [
      ['person', '001'],
      ['person', '001'],
      ['project_member', 'PM-001'],
      ['department', 'D-001'],
      ['contract', 'C-001'],
      ['project_document', 'PD-001'],
      ['contract', 'C-001'],
    ]
    const row = edgeIndex !== null ? edgeRows[edgeIndex] : tables[node]
    const record =
      edgeIndex !== null
        ? {
            record_key: row[1],
            source: edges[edgeIndex][0],
            predicate: edges[edgeIndex][2],
            target: edges[edgeIndex][1],
          }
        : { record_key: row[1], type: node }
    return { source: row.join(' / '), raw: JSON.stringify(record, null, 2) }
  }
  function inspectorContent(designer = false) {
    const isEdge = state.graphNode.startsWith('edge')
    const edgeIndex = isEdge ? Number(state.graphNode.slice(4)) : null
    const edge = isEdge ? edges[edgeIndex] : null
    const n = nodes.find((n) => n.id === state.graphNode) || nodes[0]
    const asset = assets.find((a) => a.id === n.id)
    const title = isEdge ? t(edge[2]) : t(designer ? n.id : n.sample)
    const identity = isEdge
      ? designer
        ? `org:${edge[2]}`
        : `DIRECT:R-${edgeIndex + 1}`
      : designer
        ? `org:${asset.iri}`
        : n.sub
    const evidence = evidenceRecord(n.id, edgeIndex)
    const pair = (key, value) =>
      `<div class="mini-pair"><span>${t(key)}</span><span>${value}</span></div>`
    const endpoints = isEdge
      ? `<h3>${t('relationEndpoints')}</h3><div class="mini-table">${pair('sourceType', t(edge[0]))}${pair('targetType', t(edge[1]))}</div>`
      : ''
    let content
    if (state.graphTab === 'validation') {
      content = `${notice('mockValidation')}<div class="stack">${['pass', 'violation', 'na', 'notRun'].map((k) => `<div class="row between">${badge(k)}<span>${k === 'notRun' ? '4' : '—'}</span></div>`).join('')}</div>`
    } else if (state.graphTab === 'evidence') {
      content = `<h3>${t('sourceEvidence')}</h3><div class="mini-table">${pair('runId', runIdentity(state.graphRun))}${pair('sourceRow', evidence.source)}${isEdge ? pair('relationId', identity) : ''}</div><div class="divider"></div><pre class="raw-record">${esc(evidence.raw)}</pre><p>${t('evidenceNote')}</p><div class="divider"></div>${button('executions', 'go-runs', 'link', 'arrow')}`
    } else {
      content = `<div class="mini-table">${pair('status', badge(designer ? (isEdge ? 'published' : asset.status) : 'frozen'))}${pair(designer ? 'resourceVersion' : 'version', designer ? (isEdge ? 'v1.0.0' : asset.version) : 'v1.2.0')}${!isEdge ? pair('domain', t(asset.domain)) : ''}${pair('identifier', identity)}</div><div class="divider"></div>${endpoints}`
      content += designer
        ? isEdge
          ? `<div class="divider"></div>${button('relationAssets', 'relation-assets', 'link', 'arrow')}`
          : `<h3>${t('properties')}</h3><div class="mini-table">${propertiesFor(asset)
              .map(([key, , type]) => pair(key, type))
              .join(
                '',
              )}</div><div class="divider"></div>${button('openDetail', 'open-detail', 'link', 'arrow')}`
        : `<h3>${t('sourceEvidence')}</h3><p>${t('evidenceNote')}</p>${button('viewEvidence', 'view-evidence', 'link', 'arrow')}`
    }
    return `<div class="inspect-head"><div class="row between"><span class="small">${t(isEdge ? 'relation' : 'selectedObject')}</span>${iconButton('close', 'toggle-inspector', 'close')}</div><h2>${title}</h2><div class="mono muted">${identity}</div></div><nav class="tabs inspector-tabs">${(designer ? ['details', 'validation'] : ['details', 'evidence']).map((k) => `<button data-graph-tab="${k}" class="${state.graphTab === k ? 'active' : ''}">${t(k)}</button>`).join('')}</nav><div class="inspector-content">${content}</div>`
  }
  function canvasPage() {
    const designer = state.page === 'designer'
    return `<div class="object-toolbar">${iconButton('toggleResources', 'toggle-resources', 'panel')}<div class="grow"><h1>${t('ontologyName')}</h1><span class="small">${designer ? t('workspace') : t('resultSet')} · ${designer ? 'v1.3.0' : runIdentity(state.graphRun)}</span></div>${state.dirty ? badge('unsaved') : badge(designer ? 'draft' : 'frozen')}${designer ? button('validation', 'show-validation', '', 'governance') + button('saveLayout', 'save-layout', 'primary', 'save', readonly() ? 'disabled' : '') : ''}${iconButton('focus', 'focus', 'focus')}${iconButton('toggleInspector', 'toggle-inspector', 'panel')}</div>
    <div class="canvas-body ${!state.resources ? 'hide-resources' : ''} ${!state.inspector ? 'hide-inspector' : ''}">${state.resources ? `<aside class="resource-panel"><div class="row between"><h3>${t(designer ? 'resources' : 'entityTypes')}</h3><span class="small">7</span></div><div class="searchbox">${ico('search')}<input data-input="resources" aria-label="${t('searchResources')}" placeholder="${t('searchResources')}"/></div><span class="small">${t('usedResources')}</span><div id="resource-list">${nodes.map((n, i) => `<button class="resource-item ${state.graphNode === n.id ? 'active' : ''}" data-node="${n.id}">${ico(i === 0 ? 'user' : 'assets')}<span>${t(n.id)}</span><small>${designer ? '' : '1'}</small></button>`).join('')}</div><div class="divider"></div>${badge('notRun')}<p class="small" style="margin-top:12px">${t('validationHint')}</p></aside>` : ''}
    <section class="canvas-center">${graphSvg(designer)}<div class="canvas-layout"><select id="graph-layout" aria-label="${t('layout')}"><option value="network" ${state.layout === 'network' ? 'selected' : ''}>${t('network')}</option><option value="tree" ${state.layout === 'tree' ? 'selected' : ''}>${t('tree')}</option></select></div><div class="canvas-legend">${t('graphFacts')}</div><div class="canvas-controls">${iconButton('zoomOut', 'zoom-out', 'minus')}<span class="zoom-value numeric">${Math.round(state.zoom * 100)}%</span>${iconButton('zoomIn', 'zoom-in', 'plus')}<span class="muted">│</span>${iconButton('fit', 'fit', 'focus')}</div><div class="canvas-caption">${t('canvasHint')}</div></section>
    ${state.inspector ? `<aside class="canvas-inspector">${inspectorContent(designer)}</aside>` : ''}</div>`
  }
  function mappingPage() {
    const steps = ['ontologyStep', 'sourceStep', 'configureStep', 'reviewStep', 'publishStep']
    let body = ''
    if (state.step === 1)
      body = `<div class="panel-body"><div class="form-grid"><label class="form-field">${t('mappingName')}<input data-dirty value="${t('mappingName')}" ${readonly() ? 'disabled' : ''}/></label><label class="form-field">${t('frozenOntology')}<select data-dirty ${readonly() ? 'disabled' : ''}><option>${t('ontologyName')} · v1.2.0</option></select><small>${t('frozenHint')}</small></label></div></div>`
    else if (state.step === 2)
      body = `<div class="panel-body"><div class="form-grid"><label class="form-field">${t('sourceContext')}<select data-dirty ${readonly() ? 'disabled' : ''}><option>${t('sourceName')}</option></select><small>${t('sessionSourceHint')}</small></label><label class="form-field">${t('tables')}<select data-dirty><option>public.person</option><option>public.department</option></select></label></div><div class="divider"></div>${notice('connectionNote')}${sampleTable()}</div>`
    else if (state.step === 3)
      body = `<div class="mapping-grid"><aside class="mapping-sources"><h3>${t('sourceFields')}</h3><p class="small mono" style="margin:8px 0 16px">public.person</p>${['person_id', 'full_name', 'email', 'joined_at', 'department_id'].map((field, i) => `<div class="source-chip">${field}<small>${i === 0 ? 'PK' : 'str'}</small></div>`).join('')}</aside><div class="mapping-main"><div class="row between" style="margin-bottom:12px"><h2>${t('people')} <small class="mono">org:Person</small></h2><select id="mapping-view" aria-label="${t('configurationMode')}">${['tableMode', 'graphMode'].map((k) => `<option value="${k}" ${state.mappingView === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select></div><nav class="tabs">${['entityStep', 'relationStep'].map((k) => `<button class="${state.mappingTab === k ? 'active' : ''}" data-mapping-tab="${k}">${t(k)}</button>`).join('')}</nav>
    ${state.mappingView === 'graphMode' ? `<div class="mapping-type-strip"><span class="tag mono">public.person</span>${ico('arrow')}<button class="btn" data-action="mapping-entity">${ico('assets')}${t('people')}</button>${ico('arrow')}<button class="btn" data-action="mapping-relation">${t('belongs')}</button>${ico('arrow')}<span class="tag">${t('department')}</span></div>` : ''}
    ${
      state.mappingTab === 'entityStep'
        ? `<div class="mapping-row head"><span>${t('sourceFields')}</span><span></span><span>${t('targetProperties')}</span><span>${t('rule')}</span></div>${[
            ['person_id', 'personId'],
            ['full_name', 'personName'],
            ['email', 'email'],
            ['joined_at', 'joinedAt'],
          ]
            .map(
              ([f, k], i) =>
                `<div class="mapping-row"><span class="mono">${f} ${i === 0 ? '<span class="tag">PK</span>' : ''}</span>${ico('arrow')}<select data-dirty aria-label="${f}" ${readonly() ? 'disabled' : ''}><option>${t(k)}</option><option>${t('optional')}</option></select><select data-dirty aria-label="${t('rule')} ${f}" ${readonly() ? 'disabled' : ''}>${['IDENTITY', 'TEMPLATE', 'DATE', 'ENUM', 'DECIMAL'].map((v) => `<option ${i === 3 && v === 'DATE' ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`,
            )
            .join('')}`
        : `<h3 style="margin-bottom:16px">${t('relationConfig')}</h3><div class="form-grid"><label class="form-field">${t('relation')}<select data-dirty><option>${t('belongs')}</option><option>${t('participates')}</option></select></label><label class="form-field">${t('rule')}<select data-dirty><option>FK</option><option>JUNCTION</option><option>ASSOCIATIVE</option></select></label><label class="form-field">${t('sourceFields')}<select data-dirty><option>department_id</option></select></label><label class="form-field">${t('targetProperties')}<select data-dirty><option>department.department_id</option></select></label></div>`
    }
    <div style="margin-top:16px">${notice(state.dirty ? 'mappingEditHint' : 'sessionSourceHint', state.dirty)}</div></div></div>`
    else if (state.step === 4)
      body = `<div class="panel-body">${notice('previewNote')}<div class="row between" style="margin-bottom:16px"><h2>${t('samplePreview')}</h2>${badge('notRun')}</div>${sampleTable()}</div>`
    else
      body = `<div class="panel-body"><h2>${t('publishStep')}</h2><div class="divider"></div>${notice('publishBlocked', true)}<dl class="kv"><dt>${t('version')}</dt><dd>v0.4.0</dd><dt>${t('frozenOntology')}</dt><dd>v1.2.0</dd><dt>${t('validation')}</dt><dd>${badge('notRun')}</dd><dt>${t('sourceContext')}</dt><dd>${t('sourceName')}</dd></dl>${button('publish', 'publish', 'primary', 'lock', `disabled title="${t('publishBlocked')}"`)}</div>`
    return `${heading(
      'mapping',
      'mappingDesc',
      `${state.dirty ? badge('unsaved') : badge('draft')}${button('save', 'save', '', 'save', readonly() ? 'disabled' : '')}`,
    )}<nav class="steps" aria-label="${t('mapping')}">${steps.map((s, i) => `<button class="step ${state.step === i + 1 ? 'active' : ''}" data-step="${i + 1}" ${state.step === i + 1 ? 'aria-current="step"' : ''}><span class="step-number">${i + 1}</span>${t(s)}</button>`).join('')}</nav><section class="panel"><div class="mapping-context"><div class="grow"><small>${t('mappingName')}</small><strong>${t(steps[state.step - 1])}</strong></div><div><small>${t('frozenOntology')}</small><span>${t('ontologyName')} <span class="mono">v1.2.0</span></span></div>${badge('published')}</div>${body}<footer class="mapping-footer"><span class="small">${state.step} / 5 · ${t('sample')}</span><span class="spacer"></span>${button('previous', 'previous-step', '', 'back', state.step === 1 ? 'disabled' : '')}${state.step < 5 ? button('next', 'next-step', 'primary', 'arrow') : button('executions', 'go-runs', '', 'arrow')}</footer></section>`
  }
  function sampleTable() {
    return `<div class="table-wrap"><table class="table"><thead><tr><th>person_id</th><th>full_name</th><th>department_id</th><th>joined_at</th></tr></thead><tbody><tr><td class="mono">001</td><td>${t('personSample')}</td><td class="mono">D-001</td><td class="mono">2024-03-12</td></tr><tr><td class="mono">002</td><td>${state.lang ? 'Sample person 02' : '示例人员 02'}</td><td class="mono">D-002</td><td class="mono">2025-06-08</td></tr><tr><td class="mono">003</td><td>${state.lang ? 'Sample person 03' : '示例人员 03'}</td><td class="mono">D-001</td><td class="mono">—</td></tr></tbody></table></div>`
  }
  const runData = [
    { id: '008', status: 'success', date: '12-04 16:42', duration: '00:18', count: 248 },
    { id: '007', status: 'failed', date: '12-04 16:15', duration: '00:06', count: 42 },
    { id: '006', status: 'success', date: '12-03 11:20', duration: '00:21', count: 236 },
    { id: '005', status: 'success', date: '12-02 09:30', duration: '00:19', count: 224 },
  ]
  function runIdentity(index) {
    const r = runData[index]
    return `RUN-2026${r.date.slice(0, 5).replace('-', '')}-${r.id}`
  }
  function runTable(short = false) {
    return `<div class="table-wrap"><table class="table"><thead><tr><th>${t('runId')}</th><th>${t('status')}</th><th>${t('start')}</th>${!short ? `<th>${t('records')}</th>` : ''}<th>${t('action')}</th></tr></thead><tbody>${runData
      .slice(0, short ? 3 : 4)
      .map(
        (r, i) =>
          `<tr class="${!short && state.run === i ? 'selected-row' : ''}"><td class="namecell"><strong>${t('taskName')}</strong><small class="mono">${runIdentity(runData.indexOf(r))}</small></td><td>${badge(r.status)}</td><td class="mono">${r.date}</td>${!short ? `<td class="numeric">${r.count}</td>` : ''}<td><button class="btn link" data-run="${i}">${t('inspect')}</button></td></tr>`,
      )
      .join('')}</tbody></table></div>`
  }
  function runsPage() {
    const r = runData[state.run]
    return `${heading(
      'runs',
      'runsDesc',
      button('tasks', 'show-tasks', '', 'settings'),
    )}<div class="run-layout"><section class="panel"><div class="filterbar"><h2>${t('executions')}</h2><span class="spacer"></span><span class="small">4 ${t('count')}</span></div>${runTable()}<div class="table-footer">${t('noFakeProgress')}</div></section><aside class="panel run-detail"><div class="inspect-head">${badge(r.status)}<h2>${t('runSummary')}</h2><span class="mono muted">${runIdentity(runData.indexOf(r))}</span></div><nav class="tabs inspector-tabs">${['overview', 'logs', 'quarantine'].map((k) => `<button data-run-tab="${k}" class="${state.runTab === k ? 'active' : ''}">${t(k)}</button>`).join('')}</nav>
    ${
      state.runTab === 'overview'
        ? `<div class="panel-body"><h3>${t(r.status === 'failed' ? 'runFailed' : 'runSucceeded')}</h3><dl class="kv"><dt>${t('duration')}</dt><dd class="mono">${r.duration}</dd><dt>${t('records')}</dt><dd>${r.count}</dd><dt>${t('frozenManifest')}</dt><dd>${t('modelVersion')}<br/>${t('mapping')} v0.3.0</dd><dt>${t('validation')}</dt><dd>${badge('notRun')}</dd></dl>${r.status === 'failed' ? notice('issueReason', true) + button('fixMapping', 'go-mapping', 'primary') : button('openGraph', 'go-graph', 'primary', 'graph')}</div>`
        : state.runTab === 'logs'
          ? `<div class="timeline">${[
              ['16:42:00', 'sourceContext'],
              ['16:42:02', 'frozenManifest'],
              ['16:42:05', 'records'],
              ['16:42:18', r.status === 'failed' ? 'failed' : 'success'],
            ]
              .map(
                ([time, k]) =>
                  `<div class="timeline-item"><time>${time}</time><span>${t(k)}</span></div>`,
              )
              .join('')}</div>`
          : `<div class="panel-body">${notice('issueReason', true)}<pre class="raw-record">row: 003\nfield: joined_at\nvalue: "unknown"</pre>${button('fixMapping', 'go-mapping', 'link', 'arrow')}</div>`
    }</aside></div>`
  }
  function sourcesPage() {
    return `${heading(
      'sources',
      'sourceDesc',
    )}<section class="panel"><div class="mapping-context"><div class="object-icon">${ico('sources')}</div><div class="grow"><h2>${t('sourceName')}</h2><small>PostgreSQL · ${t('readonly')}</small></div>${button('goMapping', 'go-mapping', 'primary', 'arrow')}</div>${state.sourceTab === 'sampleTab' ? `<div class="panel-body">${notice('connectionNote')}${sampleTable()}</div>` : state.sourceTab === 'catalog' ? `<table class="table"><thead><tr><th>${t('tables')}</th><th>${t('sourceFields')}</th><th>${t('action')}</th></tr></thead><tbody>${['person', 'department', 'organization', 'project'].map((x, i) => `<tr><td class="mono">public.${x}</td><td>${[8, 5, 6, 12][i]}</td><td>${button('sampleTab', 'source-sample', 'link', 'arrow')}</td></tr>`).join('')}</tbody></table>` : `<div class="panel-body">${notice('connectionNote')}<dl class="kv"><dt>${t('connectionType')}</dt><dd>PostgreSQL</dd><dt>${t('name')}</dt><dd>${t('sourceName')}</dd><dt>${t('status')}</dt><dd>${badge('notRun')}</dd><dt>${t('tables')}</dt><dd>4</dd></dl>${button('browseCatalog', 'source-catalog', '', 'sources')}</div>`}</section>`
  }
  const documentLinks = [{ node: 'people', run: 0 }, { node: 'department', run: 2 }, null]
  function knowledgePage() {
    const docs = ['doc1', 'doc2', 'doc3']
    const matches = docs
      .map((k, i) => ({ k, i }))
      .filter(({ k, i }) =>
        `${t(k)} ${t(`excerpt${i + 1}`)}`
          .toLowerCase()
          .includes(state.knowledgeQuery.toLowerCase()),
      )
    return `${heading(
      'knowledge',
      'searchDesc',
    )}<div class="search-layout"><aside class="panel base-nav"><h3 style="padding:10px">${t('bases')}</h3><button class="active" data-action="base">${ico('knowledge')}${t('baseName')}</button><div class="divider"></div><small style="padding:10px">3 ${t('documents')}</small>${docs.map((k, i) => `<button data-document="${i}">${ico('document')}<span>${t(k)}</span></button>`).join('')}</aside><section class="search-main"><form id="knowledge-search" class="searchbox">${ico('search')}<input id="knowledge-query" value="${esc(state.searchText)}" placeholder="${t('ask')}" aria-label="${t('ask')}"/><button class="btn primary small-btn" type="submit">${t('search')}</button></form><div class="panel"><div class="panel-heading"><h2>${t('results')}</h2><span class="small">${matches.length} ${t('count')}</span></div>${matches.length ? matches.map(({ k, i }) => `<article class="search-result ${state.document === i ? 'selected-result' : ''}" data-document="${i}" tabindex="0" role="button"><h3>${t(k)}</h3><span class="small">${t('baseName')} · DOC-00${i + 1} · PDF · ${t('chunk')} 1</span><p>${t(`excerpt${i + 1}`)}</p></article>`).join('') : stateView('noResults')}</div></section><aside class="panel inspect-panel"><div class="panel-heading"><h2>${t('original')}</h2>${ico('document')}</div><div class="document-reader"><h3>${t(docs[state.document])}</h3><span class="small">DOC-00${state.document + 1} · ${t('chunk')} 1 / 1</span><div class="divider"></div><p>${t(`excerpt${state.document + 1}`)}</p><p>${t(`documentBody${state.document + 1}`)}</p><small>${t('documentSample')}</small><div class="divider"></div><h3>${t('citations')}</h3>${documentLinks[state.document] ? `<p>${t('manualLink')}</p><div class="small mono">${runIdentity(documentLinks[state.document].run)}</div>${button('openLinkedFact', 'knowledge-evidence', 'link', 'arrow')}` : `<p>${t('unlinkedDocument')}</p>`}</div></aside></div>`
  }
  function governancePage() {
    return `${heading(
      'governance',
      'governanceDesc',
    )}<section class="panel"><div class="panel-heading"><h2>${t(state.governanceTab)}</h2><span class="small">${t('statusMeaning')}</span></div><table class="table"><thead><tr><th>${t('ruleName')}</th><th>${t('domain')}</th><th>${t('status')}</th><th>${t('version')}</th></tr></thead><tbody>${['rule1', 'rule2', 'rule3'].map((k, i) => `<tr><td>${t(k)}</td><td>${t('business')}</td><td>${badge(i === 0 ? 'pass' : i === 1 ? 'violation' : 'notRun')}</td><td>v1.0.0</td></tr>`).join('')}</tbody></table><div class="panel-body">${notice('mockValidation')}</div></section>`
  }
  function settingsPage() {
    const rows =
      state.settingsTab === 'users'
        ? ['admin', 'editor', 'viewer']
        : state.settingsTab === 'roles'
          ? ['admin', 'editor', 'viewer']
          : state.settingsTab === 'aiModels'
            ? ['Chat model', 'Embedding model']
            : state.settingsTab === 'audit'
              ? ['Read ontology', 'Preview mapping']
              : ['profile']
    return `${heading(
      'settings',
      'settingsDesc',
    )}<div class="detail-grid"><section class="panel"><div class="panel-heading"><h2>${t(state.settingsTab)}</h2></div>${state.settingsTab === 'profile' ? `<div class="panel-body form-grid"><label class="form-field">${t('displayName')}<input value="${t('admin')}" data-dirty ${readonly() ? 'disabled' : ''}/></label><label class="form-field">${t('loginAccount')}<input value="design-review" readonly/></label><label class="form-field full">${t('description')}<textarea data-dirty ${readonly() ? 'disabled' : ''}>${t('sample')}</textarea></label></div><div class="inline-actions">${button('save', 'save', 'primary', 'save', readonly() ? 'disabled' : '')}</div>` : `<table class="table"><thead><tr><th>${t('name')}</th><th>${t('permissions')}</th><th>${t('status')}</th></tr></thead><tbody>${rows.map((key, i) => `<tr><td><div class="row"><div class="avatar">${['A', 'E', 'V'][i % 3]}</div><strong>${t(key)}</strong></div></td><td>${t(i === 0 ? 'settings' : i === 1 ? 'edit' : 'readonly')}</td><td>${badge(state.settingsTab === 'aiModels' ? 'notRun' : 'enabled')}</td></tr>`).join('')}</tbody></table>`}</section><aside class="panel"><div class="panel-heading"><h2>${t('permissions')}</h2>${ico('lock')}</div><div class="panel-body">${notice('profileHint')}<p class="small">${t('sample')}</p></div></aside></div>`
  }
  function statesPage() {
    return `${heading(
      'states',
      'componentDesc',
    )}<div class="panel" style="margin-bottom:20px"><div class="panel-body stack"><div class="row wrap">${button('primary', 'demo', 'primary')}${button('secondary', 'demo')}${button('destructive', 'demo', 'danger')}${button('disabled', 'demo', '', '', 'disabled')}${button('loading', 'demo', '', 'clock', 'disabled')}</div><div class="row wrap">${['draft', 'published', 'pass', 'violation', 'na', 'notRun', 'frozen', 'failed'].map(badge).join('')}</div><p class="small">${t('statusMeaning')}</p><div class="swatch-row">${[
      ['#2563eb', 'action-primary'],
      ['#252c38', 'foreground-primary'],
      ['#647184', 'foreground-muted'],
      ['#24734f', 'status-pass'],
      ['#b23945', 'status-violation'],
      ['#92621b', 'status-not-run'],
    ]
      .map(
        ([c, n]) =>
          `<div class="swatch"><i style="--swatch:${c}"></i><span class="mono">${n}</span></div>`,
      )
      .join(
        '',
      )}</div></div></div><div class="state-grid">${['loading', 'empty', 'noResults', 'error', 'forbidden'].map((k) => stateView(k)).join('')}<section class="panel"><div class="panel-heading"><h2>${t('unsaved')}</h2>${badge('draft')}</div><div class="panel-body stack"><label class="form-field">${t('entityTypes')}<input class="field-error" aria-invalid="true" aria-describedby="demo-field-error"/><span id="demo-field-error" class="error-copy">${t('formError')}</span><small>${t('formHelp')}</small></label>${button('save', 'demo', 'primary', 'save')}${button('frozen', 'demo', '', 'lock', 'disabled')}</div></section></div>`
  }
  function comparePage() {
    return `${review()}<main class="compare-page"><div class="compare-heading"><div class="row between"><h1>${t('compareTitle')}</h1>${button('prototype', 'go-assets', '', 'arrow')}</div><p>${t('compareDesc')}</p></div><div class="compare-grid">${['A', 'B'].map((dir) => `<article class="direction-card"><div class="preview-frame"><iframe tabindex="-1" title="${t(`direction${dir}`)}" src="./index.html?embed=1&direction=${dir}&lang=${state.lang ? 'en' : 'zh'}&theme=${state.theme}#assets"></iframe></div><div class="direction-copy"><div class="row between"><h2>${t(`direction${dir}`)}</h2>${dir === 'A' ? badge('recommended') : ''}</div><h3 style="margin-top:12px">${t(`${dir.toLowerCase()}Desc`)}</h3><p>${t(`${dir.toLowerCase()}Trade`)}</p>${button(`choose${dir}`, `choose-${dir}`, dir === 'A' ? 'primary' : '', 'arrow')}</div></article>`).join('')}</div></main>`
  }
  function showToast(key) {
    state.toast = t(key)
    const old = document.querySelector('.toast')
    old?.remove()
    app.insertAdjacentHTML(
      'beforeend',
      `<div class="toast" role="status">${esc(state.toast)}</div>`,
    )
    setTimeout(() => {
      document.querySelector('.toast')?.remove()
      state.toast = ''
    }, 4000)
  }
  let focusBeforeModal
  function openModal(kind) {
    focusBeforeModal = document.activeElement
    state.modal = kind
    renderModal()
    setTimeout(() => document.querySelector('.dialog input,.dialog button')?.focus(), 0)
  }
  function closeModal() {
    state.modal = null
    document.querySelector('.dialog-scrim')?.remove()
    document.querySelector('.app-shell')?.removeAttribute('inert')
    focusBeforeModal?.focus()
  }
  function renderModal() {
    document.querySelector('.dialog-scrim')?.remove()
    if (!state.modal) return
    const kind = state.modal
    const body =
      kind === 'quick'
        ? `<h2 id="dialog-title">${t('quickSearch')}</h2><div class="searchbox">${ico('search')}<input data-input="quick" aria-label="${t('quickSearch')}" placeholder="${t('quickSearch')}"/></div><div class="dialog-list">${pages.map((p) => `<button class="btn ghost" data-page="${p}">${ico(p)}${t(p)}</button>`).join('')}</div>`
        : kind === 'unsaved'
          ? `<h2 id="dialog-title">${t('unsaved')}</h2><p>${t('unsavedHint')}</p><div class="row">${button('stay', 'close-modal', 'primary')}${button('discard', 'discard', 'danger')}</div>`
          : kind === 'tasks'
            ? `<h2 id="dialog-title">${t('tasks')}</h2><p>${t('taskName')}</p><dl class="kv"><dt>${t('mapping')}</dt><dd>${t('mappingName')} v0.3.0</dd><dt>${t('frozenOntology')}</dt><dd>v1.2.0</dd><dt>${t('status')}</dt><dd>${badge('published')}</dd></dl>${button('executions', 'go-runs', 'primary')}`
            : `<h2 id="dialog-title">${t(kind === 'create' ? 'newEntity' : kind === 'revision' ? 'newRevision' : 'edit')}</h2><p>${t('createHint')}</p><form id="asset-form"><div class="form-grid"><label class="form-field full">${t('name')}<input id="edit-name" required value="${kind === 'create' ? '' : esc(assetName(currentAsset()))}"/></label><label class="form-field">${t('identifier')}<input id="edit-id" required pattern="[A-Za-z][A-Za-z0-9_]*" value="${kind === 'create' ? '' : currentAsset().iri}"/></label><label class="form-field">${t('domain')}<select id="edit-domain">${['business', 'operations', 'procurement'].map((d) => `<option value="${d}">${t(d)}</option>`).join('')}</select></label><label class="form-field full">${t('description')}<textarea id="edit-description">${kind === 'create' ? '' : assetDesc(currentAsset())}</textarea></label></div><div class="divider"></div><div class="row">${button('cancel', 'close-modal')}<button type="submit" class="btn primary">${ico('save')}${t('save')}</button></div></form>`
    app.insertAdjacentHTML(
      'beforeend',
      `<div class="dialog-scrim"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div class="dialog-body"><div style="float:right">${iconButton('close', 'close-modal', 'close')}</div>${body}</div></section></div>`,
    )
    document.querySelector('.app-shell')?.setAttribute('inert', '')
  }
  const renderers = {
    dashboard,
    assets: assetsPage,
    'asset-detail': assetDetail,
    designer: canvasPage,
    sources: sourcesPage,
    mapping: mappingPage,
    runs: runsPage,
    graph: canvasPage,
    knowledge: knowledgePage,
    governance: governancePage,
    settings: settingsPage,
    states: statesPage,
  }
  function render() {
    if (!renderers[state.page] && state.page !== 'compare') state.page = 'dashboard'
    document.documentElement.lang = state.lang ? 'en' : 'zh-CN'
    document.documentElement.dataset.theme = state.theme
    document.body.className = `direction-${state.direction.toLowerCase()} ${params.has('embed') ? 'embed' : ''}`
    document.title = `${t('product')} · ${t(state.page === 'compare' ? 'compare' : activePage())}`
    const special = ['loading', 'empty', 'noResults', 'error', 'forbidden'].includes(state.scenario)
    app.innerHTML =
      state.page === 'compare'
        ? comparePage()
        : shell(special ? heading(activePage(), '') + stateView() : renderers[state.page]())
    document.querySelectorAll('[data-dirty]').forEach((el, index) => {
      const key = [state.page, state.step, state.mappingTab, index].join(':')
      el.dataset.formKey = key
      if (key in state.formDraft) el.value = state.formDraft[key]
      if (readonly()) el.disabled = true
    })
    if (state.modal) renderModal()
    bindCanvas()
    document.querySelectorAll('.preview-frame').forEach((el) => {
      const resize = () => {
        const scale = el.clientWidth / 1440
        el.style.height = `${900 * scale}px`
        el.querySelector('iframe').style.transform = `scale(${scale})`
      }
      resize()
      new ResizeObserver(resize).observe(el)
    })
  }
  function go(page, force = false) {
    if (state.dirty && !force && page !== state.page) {
      state.pendingPage = page
      openModal('unsaved')
      return
    }
    closeModal()
    state.page = page
    state.scenario = 'normal'
    state.graphTab = 'details'
    state.inspector = true
    history.replaceState(null, '', `${location.pathname + location.search}#${page}`)
    render()
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  function preserveInputRender(input) {
    const key = input.dataset.input
    const pos = input.selectionStart
    render()
    const next = document.querySelector(`[data-input="${key}"]`)
    next?.focus()
    if (pos !== null) next?.setSelectionRange(pos, pos)
  }
  app.addEventListener('click', (e) => {
    const target = e.target.closest(
      '[data-action],[data-mapping-tab],[data-page],[data-asset],[data-detail],[data-node],[data-edge],[data-tab],[data-step],[data-run],[data-run-tab],[data-document],[data-detail-tab],[data-graph-tab]',
    )
    if (!target || target.disabled) return
    if (target.dataset.page) {
      go(target.dataset.page)
      return
    }
    if (target.dataset.asset) {
      state.selected = target.dataset.asset
      state.inspector = true
      render()
      return
    }
    if (target.dataset.detail) {
      state.selected = target.dataset.detail
      state.tab = 'overview'
      go('asset-detail')
      return
    }
    if (target.dataset.node || target.dataset.edge !== undefined) {
      state.graphNode = target.dataset.node || `edge${target.dataset.edge}`
      state.inspector = true
      updateGraphSelection()
      return
    }
    if (target.dataset.detailTab) {
      state.tab = target.dataset.detailTab
      render()
      return
    }
    if (target.dataset.graphTab) {
      state.graphTab = target.dataset.graphTab
      render()
      return
    }
    if (target.dataset.mappingTab) {
      state.mappingTab = target.dataset.mappingTab
      render()
      return
    }
    if (target.dataset.step) {
      state.step = Number(target.dataset.step)
      render()
      return
    }
    if (target.dataset.run !== undefined) {
      state.run = Number(target.dataset.run)
      state.runTab = 'overview'
      if (state.page === 'runs') {
        render()
      } else {
        go('runs')
      }
      return
    }
    if (target.dataset.runTab) {
      state.runTab = target.dataset.runTab
      render()
      return
    }
    if (target.dataset.document !== undefined) {
      state.document = Number(target.dataset.document)
      render()
      return
    }
    if (target.dataset.tab) {
      const tab = target.dataset.tab
      if (state.page === 'assets') {
        state.assetTab = tab
        render()
      } else if (state.page === 'sources') {
        state.sourceTab = tab
        render()
      } else if (state.page === 'settings') {
        state.settingsTab = tab
        render()
      } else if (state.page === 'governance') {
        state.governanceTab = tab
        render()
      } else if (tab === 'tasks') {
        openModal('tasks')
      } else if (tab === 'documents') {
        state.document = 0
        render()
        showToast('documents')
      } else if (tab === 'entityList') {
        go('assets')
      } else if (tab === 'evidence') {
        state.graphTab = 'evidence'
        render()
      }
      return
    }
    const action = target.dataset.action
    if (action?.startsWith('go-')) {
      if (action === 'go-graph' && state.page === 'runs' && runData[state.run].status === 'success')
        state.graphRun = state.run
      if (action === 'go-graph' && state.page === 'dashboard') state.graphRun = 0
      if (action === 'go-runs' && state.page === 'graph') {
        state.run = state.graphRun
        state.runTab = 'overview'
      }
      go(action.slice(3))
      return
    }
    if (action === 'theme') {
      state.theme = state.theme === 'light' ? 'dark' : 'light'
      render()
    } else if (action === 'language') {
      state.lang = 1 - state.lang
      render()
    } else if (action === 'compare') {
      go('compare')
    } else if (action === 'choose-A' || action === 'choose-B') {
      state.direction = action.slice(-1)
      go('assets')
    } else if (action === 'collapse') {
      state.collapsed = !state.collapsed
      if (isCanvas()) {
        const shellEl = document.querySelector('.app-shell')
        shellEl.classList.toggle('collapsed')
      } else render()
    } else if (action === 'clear-filters' || action === 'recover') {
      state.query = ''
      state.status = ''
      state.domain = ''
      state.knowledgeQuery = ''
      state.searchText = ''
      state.scenario = 'normal'
      render()
    } else if (action === 'home') {
      go('dashboard')
    } else if (action === 'sort') {
      state.sort = !state.sort
      render()
    } else if (action === 'clear-selection') {
      state.checks.clear()
      render()
    } else if (action === 'check-all') {
      const rows = assetRows()
      if (rows.every((a) => state.checks.has(a.id))) state.checks.clear()
      else rows.forEach((a) => state.checks.add(a.id))
      render()
    } else if (action === 'close-inspector') {
      state.inspector = false
      render()
    } else if (action === 'toggle-inspector') {
      state.inspector = !state.inspector
      render()
    } else if (action === 'toggle-resources') {
      state.resources = !state.resources
      render()
    } else if (action === 'focus') {
      const bothHidden = !state.resources && !state.inspector
      state.resources = bothHidden
      state.inspector = bothHidden
      render()
    } else if (action === 'zoom-in' || action === 'zoom-out') {
      state.zoom = Math.max(0.4, Math.min(2, state.zoom + (action === 'zoom-in' ? 0.1 : -0.1)))
      updateViewport()
    } else if (action === 'fit') {
      state.zoom = 1
      state.panX = 0
      state.panY = 0
      updateViewport()
    } else if (action === 'open-detail') {
      if (state.page === 'designer') state.selected = state.graphNode
      state.tab = 'overview'
      go('asset-detail')
    } else if (action === 'relation-assets') {
      state.assetTab = 'relations'
      go('assets')
    } else if (action === 'back-assets') {
      go('assets')
    } else if (action === 'entity-types') {
      state.assetTab = 'entityTypes'
      render()
    } else if (action === 'new-asset') {
      openModal('create')
    } else if (action === 'edit-asset') {
      openModal('edit')
    } else if (action === 'new-revision') {
      openModal('revision')
    } else if (action === 'save-layout') {
      state.dirty = false
      state.scenario = 'normal'
      render()
      showToast('layoutSaved')
    } else if (action === 'mapping-entity' || action === 'mapping-relation') {
      state.mappingTab = action === 'mapping-entity' ? 'entityStep' : 'relationStep'
      render()
    } else if (action === 'save') {
      state.dirty = false
      state.scenario = 'normal'
      render()
      showToast('saveSample')
    } else if (action === 'show-validation') {
      state.graphTab = 'validation'
      state.inspector = true
      render()
    } else if (action === 'view-evidence') {
      state.graphTab = 'evidence'
      render()
    } else if (action === 'knowledge-evidence') {
      const link = documentLinks[state.document]
      if (!link) return
      state.graphNode = link.node
      state.graphRun = link.run
      go('graph')
      state.graphTab = 'evidence'
      render()
    } else if (action === 'next-step') {
      state.step = Math.min(5, state.step + 1)
      render()
    } else if (action === 'previous-step') {
      state.step = Math.max(1, state.step - 1)
      render()
    } else if (action === 'source-catalog') {
      state.sourceTab = 'catalog'
      render()
    } else if (action === 'source-sample') {
      state.sourceTab = 'sampleTab'
      render()
    } else if (action === 'quick-search') {
      openModal('quick')
    } else if (action === 'show-tasks') {
      openModal('tasks')
    } else if (action === 'close-modal') {
      closeModal()
    } else if (action === 'discard') {
      state.dirty = false
      go(state.pendingPage, true)
    } else if (action === 'skip') {
      e.preventDefault()
      document.getElementById('main')?.focus()
    } else if (action === 'demo') {
      showToast('sample')
    } else if (action === 'base') {
      state.knowledgeQuery = ''
      state.searchText = ''
      render()
    }
  })
  app.addEventListener('change', (e) => {
    const el = e.target
    if (el.id === 'mapping-view') {
      state.mappingView = el.value
      render()
    }
    if (el.id === 'direction') {
      state.direction = el.value
      render()
    }
    if (el.id === 'scenario') {
      state.scenario = el.value
      state.dirty = el.value === 'unsaved'
      render()
    }
    if (el.id === 'asset-domain' || el.name === 'domain') {
      state.domain = el.value
      render()
    }
    if (el.id === 'asset-status' || el.name === 'status') {
      state.status = el.value
      render()
    }
    if (el.dataset.check) {
      if (el.checked) {
        state.checks.add(el.dataset.check)
      } else {
        state.checks.delete(el.dataset.check)
      }
      render()
    }
    if (el.id === 'graph-layout') {
      state.layout = el.value
      state.zoom = 1
      state.panX = 0
      state.panY = 0
      render()
    }
    if (el.hasAttribute('data-dirty')) {
      markDirty(el)
    }
  })
  app.addEventListener('input', (e) => {
    const el = e.target
    if (el.dataset.input === 'asset-search') {
      state.query = el.value
      preserveInputRender(el)
    }
    if (el.dataset.input === 'resources') {
      document
        .querySelectorAll('.resource-item')
        .forEach(
          (item) =>
            (item.hidden = !item.textContent.toLowerCase().includes(el.value.toLowerCase())),
        )
    }
    if (el.dataset.input === 'quick') {
      document
        .querySelectorAll('.dialog-list button')
        .forEach(
          (item) =>
            (item.hidden = !item.textContent.toLowerCase().includes(el.value.toLowerCase())),
        )
    }
    if (el.id === 'knowledge-query') state.searchText = el.value
    if (el.hasAttribute('data-dirty')) markDirty(el)
  })
  function markDirty(el) {
    state.dirty = true
    state.formDraft[el.dataset.formKey] = el.value
    const badgeEl = document.querySelector('.page-actions .badge')
    if (badgeEl) badgeEl.outerHTML = badge('unsaved')
    else document.querySelector('.page-actions')?.insertAdjacentHTML('afterbegin', badge('unsaved'))
  }
  app.addEventListener('submit', (e) => {
    e.preventDefault()
    if (e.target.id === 'knowledge-search') {
      state.knowledgeQuery = state.searchText
      render()
    }
    if (e.target.id === 'asset-form') {
      const label = document.getElementById('edit-name').value
      const iri = document.getElementById('edit-id').value
      const domain = document.getElementById('edit-domain').value
      if (state.modal === 'create' || state.modal === 'revision') {
        const version = state.modal === 'revision' ? 'v1.3.0' : 'v0.1.0'
        const id = `sample-${state.extraAssets.length + 1}`
        state.extraAssets.push({
          id,
          iri,
          label,
          domain,
          status: 'draft',
          version,
          properties: state.modal === 'revision' ? currentAsset().properties : 0,
          schemaId:
            state.modal === 'revision' ? currentAsset().schemaId || currentAsset().id : null,
          date: '12-05 10:00',
        })
        state.selected = id
      } else {
        const a = currentAsset()
        a.label = label
        a.iri = iri
        a.domain = domain
      }
      closeModal()
      state.dirty = false
      render()
      showToast('saveSample')
    }
  })
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (!state.modal) openModal('quick')
    }
    if (e.key === 'Escape' && state.modal) {
      e.preventDefault()
      closeModal()
    }
    if (e.key === 'Tab' && state.modal) {
      const items = [
        ...document.querySelectorAll(
          '.dialog button:not([disabled]),.dialog input,.dialog select,.dialog textarea',
        ),
      ].filter((x) => !x.hidden)
      const first = items[0],
        last = items.at(-1)
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.target.matches('[data-node],[data-edge],article[data-document]')
    ) {
      e.preventDefault()
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }
  })
  function updateViewport() {
    const g = document.querySelector('.viewport')
    g?.setAttribute(
      'transform',
      `translate(${state.panX} ${state.panY}) translate(410 280) scale(${state.zoom}) translate(-410 -280)`,
    )
    const label = document.querySelector('.zoom-value')
    if (label) label.textContent = `${Math.round(state.zoom * 100)}%`
  }
  function updateGraphSelection() {
    document
      .querySelectorAll('.graph-node')
      .forEach((n) => n.classList.toggle('selected', n.dataset.node === state.graphNode))
    document
      .querySelectorAll('.edge')
      .forEach((n) =>
        n
          .querySelector('.graph-edge')
          .classList.toggle('selected', `edge${n.dataset.edge}` === state.graphNode),
      )
    document
      .querySelectorAll('.resource-item')
      .forEach((n) => n.classList.toggle('active', n.dataset.node === state.graphNode))
    const inspector = document.querySelector('.canvas-inspector')
    if (inspector) inspector.innerHTML = inspectorContent(state.page === 'designer')
    else render()
  }
  function bindCanvas() {
    const svg = document.querySelector('.canvas-svg')
    if (!svg) return
    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (e.ctrlKey || e.metaKey) {
          state.zoom = Math.max(0.4, Math.min(2, state.zoom - e.deltaY * 0.002))
        } else {
          const r = svg.getBoundingClientRect()
          state.panX -= (e.deltaX * 820) / r.width
          state.panY -= (e.deltaY * 560) / r.height
        }
        updateViewport()
      },
      { passive: false },
    )
    let drag
    svg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-node],[data-edge]')) return
      drag = { x: e.clientX, y: e.clientY, px: state.panX, py: state.panY }
      svg.setPointerCapture(e.pointerId)
    })
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return
      const r = svg.getBoundingClientRect()
      state.panX = drag.px + ((e.clientX - drag.x) * 820) / r.width
      state.panY = drag.py + ((e.clientY - drag.y) * 560) / r.height
      updateViewport()
    })
    ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) =>
      svg.addEventListener(name, () => {
        drag = null
      }),
    )
  }
  window.addEventListener('hashchange', () => {
    const page = location.hash.slice(1)
    if (page !== state.page) go(page)
  })
  window.addEventListener('beforeunload', (e) => {
    if (state.dirty) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
  render()
})()
