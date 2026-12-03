import {
  compute,
  inputsFromParams,
  paramsFromInputs,
  type CalcInput,
  type StartPath,
  type UnitType,
  type Cuisine,
} from '../lib/calculator';
import { usd } from '../lib/format';

const normalize = (input: CalcInput): CalcInput => {
  if (input.path === 'trailer') return { ...input, unit: 'trailer' };
  if (input.unit === 'trailer') return { ...input, path: 'trailer' };
  return input;
};

const readForm = (form: HTMLFormElement): CalcInput => {
  const data = new FormData(form);
  const raw: CalcInput = {
    path: (data.get('path') as StartPath) ?? 'used',
    unit: (data.get('unit') as UnitType) ?? 'truck',
    cuisine: (data.get('cuisine') as Cuisine) ?? 'taco',
    state: (data.get('state') as string) ?? 'AZ',
    commissary: data.get('commissary') === '1',
  };
  return raw;
};

const applyForm = (form: HTMLFormElement, input: CalcInput) => {
  const setRadio = (name: string, value: string) => {
    const nodes = form.elements.namedItem(name);
    if (!(nodes instanceof RadioNodeList)) return;
    for (const node of Array.from(nodes)) {
      if (node instanceof HTMLInputElement) node.checked = node.value === value;
    }
  };

  setRadio('path', input.path);
  setRadio('unit', input.unit);

  const cuisine = form.elements.namedItem('cuisine');
  if (cuisine instanceof HTMLSelectElement) cuisine.value = input.cuisine;

  const state = form.elements.namedItem('state');
  if (state instanceof HTMLSelectElement) state.value = input.state;

  const commissary = form.elements.namedItem('commissary');
  if (commissary instanceof HTMLInputElement) commissary.checked = input.commissary;
};

export function initCalculator() {
  const root = document.querySelector<HTMLElement>('[data-calc]');
  if (!root) return;

  const form = root.querySelector<HTMLFormElement>('[data-calc-form]');
  if (!form) return;

  const live = root.querySelector<HTMLElement>('[data-calc-results]');
  const share = root.querySelector<HTMLButtonElement>('[data-share]');
  const shareLabel = root.querySelector<HTMLElement>('[data-share-label]');

  const query = new URLSearchParams(window.location.search);
  const hasQuery = ['p', 'u', 'c', 's', 'm'].some((key) => query.has(key));
  const initial = hasQuery ? normalize(inputsFromParams(query)) : normalize(inputsFromParams(new URLSearchParams()));
  applyForm(form, initial);

  const setText = (key: string, value: string) => {
    root.querySelectorAll<HTMLElement>(`[data-out="${key}"]`).forEach((node) => {
      node.textContent = value;
    });
  };

  const render = (input: CalcInput) => {
    const result = compute(input);

    setText('total-low', usd(result.total.low));
    setText('total-high', usd(result.total.high));
    setText('tier-low', usd(result.total.low));
    setText('tier-mid', usd(result.total.mid));
    setText('tier-high', usd(result.total.high));

    for (const line of result.lines) {
      const row = root.querySelector<HTMLElement>(`[data-line="${line.key}"]`);
      if (!row) continue;
      const low = row.querySelector<HTMLElement>('[data-line-low]');
      const high = row.querySelector<HTMLElement>('[data-line-high]');
      if (low) low.textContent = usd(line.low);
      if (high) high.textContent = usd(line.high);
    }

    setText('month-low', usd(result.monthly.low));
    setText('month-high', usd(result.monthly.high));
    setText('units', String(result.breakEven.unitsPerDay));

    const stateNote = root.querySelector<HTMLElement>('[data-out="state-note"]');
    if (stateNote) {
      stateNote.textContent = result.state.verified
        ? `Permit line uses ${result.state.name} figures.`
        : 'Permit line uses the national median.';
      stateNote.dataset.stateVerified = result.state.verified ? 'true' : 'false';
      stateNote.title = result.state.note;
    }

    if (live) live.dataset.ready = 'true';
    return result;
  };

  const syncUrl = (input: CalcInput, mode: 'replace' | 'push' = 'replace') => {
    const params = paramsFromInputs(input).toString();
    const next = `${window.location.pathname}?${params}#calculator`;
    if (mode === 'push') {
      window.history.pushState(null, '', next);
    } else {
      window.history.replaceState(null, '', next);
    }
  };

  const update = (changed?: string) => {
    let input = readForm(form);

    if (changed === 'path') {
      // Choosing a trailer body implies the trailer route. Choosing any other
      // route releases the trailer-only unit.
      if (input.path === 'trailer') input = { ...input, unit: 'trailer' };
      else if (input.unit === 'trailer') input = { ...input, unit: 'truck' };
    } else if (changed === 'unit') {
      if (input.unit === 'trailer') input = { ...input, path: 'trailer' };
      else if (input.path === 'trailer') input = { ...input, path: 'used' };
    }

    input = normalize(input);
    applyForm(form, input);
    const result = render(input);
    syncUrl(result.input);
  };

  form.addEventListener('input', (event) => {
    const target = event.target;
    update(target instanceof HTMLElement ? target.getAttribute('name') ?? undefined : undefined);
  });

  if (share) {
    share.addEventListener('click', async () => {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        if (shareLabel) shareLabel.textContent = 'Link copied';
      } catch {
        if (shareLabel) shareLabel.textContent = 'Copy failed';
      }
      window.setTimeout(() => {
        if (shareLabel) shareLabel.textContent = 'Copy link';
      }, 2200);
    });
  }

  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(window.location.search);
    applyForm(form, normalize(inputsFromParams(params)));
    render(normalize(inputsFromParams(params)));
  });

  update();
}
