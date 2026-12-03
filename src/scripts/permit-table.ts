export function initPermitTable() {
  const root = document.querySelector<HTMLElement>('[data-permit-table]');
  if (!root) return;

  const table = root.querySelector<HTMLTableElement>('[data-table]');
  const tbody = table?.querySelector('tbody');
  if (!table || !tbody) return;

  const rows = Array.from(tbody.querySelectorAll<HTMLTableRowElement>('[data-row]'));
  const stateFilter = root.querySelector<HTMLSelectElement>('[data-filter-state]');
  const statusFilter = root.querySelector<HTMLSelectElement>('[data-filter-status]');
  const counter = root.querySelector<HTMLElement>('[data-row-count]');
  const sortSelect = root.querySelector<HTMLSelectElement>('[data-sort-select]');
  const headers = Array.from(table.querySelectorAll<HTMLButtonElement>('[data-sort]'));

  let sortKey: 'state' | 'fee' | 'verified' = 'state';
  let direction: 1 | -1 = 1;

  const valueFor = (row: HTMLTableRowElement, key: typeof sortKey): string | number => {
    if (key === 'state') return row.dataset.name?.toLowerCase() ?? '';
    if (key === 'fee') {
      const raw = row.dataset.fee ?? '';
      return raw === '' ? Number.POSITIVE_INFINITY : Number(raw);
    }
    return row.dataset.verified || '9999-99-99';
  };

  const applyFilters = () => {
    const state = stateFilter?.value ?? '';
    const status = statusFilter?.value ?? '';
    let visible = 0;

    for (const row of rows) {
      const stateMatch = !state || row.dataset.state === state;
      const statusMatch = !status || row.dataset.status === status;
      const show = stateMatch && statusMatch;
      row.hidden = !show;
      if (show) visible += 1;
    }

    if (counter) counter.textContent = `${visible} of ${rows.length}`;
  };

  const sortRows = (key: typeof sortKey, dir: 1 | -1) => {
    const sorted = [...rows].sort((a, b) => {
      const av = valueFor(a, key);
      const bv = valueFor(b, key);

      // Missing fees and dates always sort last, in both directions.
      if (av === Number.POSITIVE_INFINITY && bv === Number.POSITIVE_INFINITY) return 0;
      if (av === Number.POSITIVE_INFINITY) return 1;
      if (bv === Number.POSITIVE_INFINITY) return -1;

      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });

    for (const row of sorted) tbody.appendChild(row);
    applyFilters();
  };

  const activateSort = (key: typeof sortKey, dir: 1 | -1) => {
    sortKey = key;
    direction = dir;

    for (const th of table.querySelectorAll('th[aria-sort]')) th.removeAttribute('aria-sort');
    const activeButton = table.querySelector<HTMLButtonElement>(`[data-sort="${key}"]`);
    activeButton?.closest('th')?.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');

    if (sortSelect) sortSelect.value = `${key}:${dir === 1 ? 'asc' : 'desc'}`;
    sortRows(key, dir);
  };

  for (const button of headers) {
    button.addEventListener('click', () => {
      const key = button.dataset.sort as typeof sortKey;
      activateSort(key, key === sortKey ? (direction === 1 ? -1 : 1) : 1);
    });
  }

  sortSelect?.addEventListener('change', () => {
    const [key, dir] = sortSelect.value.split(':') as [typeof sortKey, 'asc' | 'desc'];
    activateSort(key, dir === 'asc' ? 1 : -1);
  });

  stateFilter?.addEventListener('change', applyFilters);
  statusFilter?.addEventListener('change', applyFilters);

  applyFilters();
}
