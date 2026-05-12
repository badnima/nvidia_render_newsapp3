const state = {
  payload: null,
  query: '',
  onlyWithNews: false
};

const elements = {
  dateInput: document.querySelector('#dateInput'),
  refreshButton: document.querySelector('#refreshButton'),
  companySearch: document.querySelector('#companySearch'),
  onlyWithNews: document.querySelector('#onlyWithNews'),
  companyGrid: document.querySelector('#companyGrid'),
  warningPanel: document.querySelector('#warningPanel'),
  companiesMetric: document.querySelector('#companiesMetric'),
  updatesMetric: document.querySelector('#updatesMetric'),
  sourcesMetric: document.querySelector('#sourcesMetric'),
  generatedMetric: document.querySelector('#generatedMetric'),
  loadingTemplate: document.querySelector('#loadingTemplate')
};

const localToday = new Date().toISOString().slice(0, 10);
elements.dateInput.value = localToday;

elements.refreshButton.addEventListener('click', () => {
  loadDigest(true);
});

elements.dateInput.addEventListener('change', () => {
  loadDigest(true);
});

elements.companySearch.addEventListener('input', (event) => {
  state.query = event.target.value.trim().toLowerCase();
  renderCompanies();
});

elements.onlyWithNews.addEventListener('change', (event) => {
  state.onlyWithNews = event.target.checked;
  renderCompanies();
});

loadDigest(false);

async function loadDigest(refresh) {
  setLoading(true);
  renderSkeletons();

  try {
    const params = new URLSearchParams({
      date: elements.dateInput.value || localToday
    });

    if (refresh) {
      params.set('refresh', 'true');
    }

    const response = await fetch(`/api/news?${params}`);
    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    state.payload = await response.json();
    elements.dateInput.value = state.payload.date;
    renderMetrics();
    renderWarnings();
    renderCompanies();
  } catch (error) {
    state.payload = null;
    elements.companyGrid.innerHTML = `
      <article class="company-card">
        <div class="company-header">
          <div class="company-title">
            <h2>News lookup failed</h2>
            <span>${escapeHtml(error.message)}</span>
          </div>
        </div>
        <p class="empty-state">Try refreshing in a moment. Some public news feeds rate-limit automated requests.</p>
      </article>
    `;
  } finally {
    setLoading(false);
  }
}

function setLoading(isLoading) {
  elements.refreshButton.disabled = isLoading;
  elements.refreshButton.textContent = isLoading ? 'Refreshing' : 'Refresh';
}

function renderSkeletons() {
  elements.warningPanel.hidden = true;
  elements.companyGrid.innerHTML = '';

  for (let index = 0; index < 8; index += 1) {
    elements.companyGrid.append(elements.loadingTemplate.content.cloneNode(true));
  }
}

function renderMetrics() {
  const { metrics, generatedAt } = state.payload;
  elements.companiesMetric.textContent = metrics.companiesTracked;
  elements.updatesMetric.textContent = metrics.updatesFound;
  elements.sourcesMetric.textContent = metrics.sourcesWithUpdates;
  elements.generatedMetric.textContent = formatGenerated(generatedAt);
}

function renderWarnings() {
  const warnings = state.payload?.warnings || [];

  if (!warnings.length) {
    elements.warningPanel.hidden = true;
    elements.warningPanel.textContent = '';
    return;
  }

  elements.warningPanel.hidden = false;
  elements.warningPanel.textContent = warnings.join(' · ');
}

function renderCompanies() {
  const payload = state.payload;
  if (!payload) {
    return;
  }

  const companies = payload.companies.filter((company) => {
    const matchesSearch =
      !state.query ||
      company.name.toLowerCase().includes(state.query) ||
      (company.ticker || '').toLowerCase().includes(state.query);
    const matchesNews = !state.onlyWithNews || company.updates.length > 0;
    return matchesSearch && matchesNews;
  });

  elements.companyGrid.innerHTML = companies.map(renderCompanyCard).join('');
}

function renderCompanyCard(company) {
  const ticker = company.ticker ? company.ticker : 'Private';
  const articlesPerCompany = state.payload?.metrics?.articlesPerCompany || company.updates.length;
  const updates = company.updates.length
    ? company.updates.map(renderUpdate).join('')
    : `<p class="empty-state">No top updates found from the tracked sources for this date.</p>`;

  return `
    <article class="company-card">
      <div class="company-header">
        <div class="company-title">
          <h2>${escapeHtml(company.name)}</h2>
          <span>${escapeHtml(ticker)}</span>
        </div>
        <span class="count-pill">${company.updates.length}/${articlesPerCompany}</span>
      </div>
      <div class="updates-list">${updates}</div>
    </article>
  `;
}

function renderUpdate(update) {
  return `
    <a class="update-item" href="${escapeAttribute(update.url)}" target="_blank" rel="noopener noreferrer">
      <div class="source-row">
        <span class="source-dot" aria-hidden="true"></span>
        <span>${escapeHtml(update.source.label)}</span>
        <span>${formatPublished(update.publishedAt)}</span>
      </div>
      <h3>${escapeHtml(update.title)}</h3>
      <p>${escapeHtml(update.summary)}</p>
    </a>
  `;
}

function formatGenerated(value) {
  if (!value) {
    return '--';
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}

function formatPublished(value) {
  if (!value) {
    return '';
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll('`', '&#96;');
}
