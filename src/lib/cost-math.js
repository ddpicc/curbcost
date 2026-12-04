// Pure cost arithmetic shared by the Astro pages, the client calculator, and
// the build-time price check. No Astro or browser APIs live here, so the same
// functions can run in Node and in the bundled client module.
//
// Every figure is derived from data/cost-model.json. Do not hard-code a price
// anywhere else: src/pages/index.astro renders these results and
// scripts/check-prices.mjs rejects any amount on the home page that is not in
// the output set.

const round = (value) => Math.round(value);

const BUILD_PATH_KEYS = {
  used: 'used_refresh',
  new: 'new_fitout',
  diy: 'diy',
  trailer: 'trailer_fitout',
};

export function statePermitRange(model) {
  const rows = Object.values(model.permits.by_state);
  return {
    low: Math.min(...rows.map((row) => row.low)),
    high: Math.max(...rows.map((row) => row.high)),
  };
}

export function computeNumbers(model, input) {
  const path = input.path === 'diy' ? model.truck.diy_shell : model.truck[input.path];
  const buildout = model.buildout[BUILD_PATH_KEYS[input.path]];
  const equipment = model.equipment[input.cuisine];

  // A trailer purchase already includes a trailer body; the unit-type scale
  // only applies to truck and kiosk conversions.
  const scale = input.path === 'trailer' ? 1 : model.unit_scale.values[input.unit];

  const vehicle = { low: round(path.low * scale), high: round(path.high * scale) };
  const build = { low: round(buildout.low * scale), high: round(buildout.high * scale) };

  const stateEntry = model.permits.by_state[input.state];
  const permitRange = stateEntry ?? model.permits.national_median;

  const months = model.insurance.prepay_months;
  const insurancePrepay = {
    low: round((model.insurance.annual_low / 12) * months),
    high: round((model.insurance.annual_high / 12) * months),
  };

  const inventory = model.inventory;
  const deposits = input.commissary ? model.deposits.with_commissary : model.deposits.without_commissary;

  const lines = [
    { key: 'vehicle', ...vehicle },
    { key: 'buildout', ...build },
    { key: 'equipment', low: equipment.low, high: equipment.high },
    { key: 'permits', low: permitRange.low, high: permitRange.high },
    { key: 'insurance', ...insurancePrepay },
    { key: 'inventory', low: inventory.low, high: inventory.high },
    { key: 'deposits', low: deposits.low, high: deposits.high },
  ];

  const low = lines.reduce((sum, line) => sum + line.low, 0);
  const high = lines.reduce((sum, line) => sum + line.high, 0);

  const commissary = input.commissary
    ? model.monthly_fixed.commissary_existing
    : model.monthly_fixed.commissary;

  const monthlyLines = [
    { key: 'commissary', low: commissary.low, high: commissary.high },
    { key: 'fuel', low: model.monthly_fixed.fuel.low, high: model.monthly_fixed.fuel.high },
    { key: 'maintenance', low: model.monthly_fixed.maintenance.low, high: model.monthly_fixed.maintenance.high },
    { key: 'insurance', low: model.monthly_fixed.insurance.low, high: model.monthly_fixed.insurance.high },
  ];
  const monthLow = monthlyLines.reduce((sum, line) => sum + line.low, 0);
  const monthHigh = monthlyLines.reduce((sum, line) => sum + line.high, 0);
  const monthMid = round((monthLow + monthHigh) / 2);

  const avgTicket = model.assumptions.avg_ticket;
  const margin = 1 - model.assumptions.food_cost_pct;
  const days = model.assumptions.operating_days_per_month;
  const unitsPerDay = Math.ceil(monthMid / days / (avgTicket * margin));
  const revenuePerMonth = Math.round(monthMid / margin);

  return {
    lines,
    total: { low, high, mid: round((low + high) / 2) },
    monthly: { low: monthLow, high: monthHigh, mid: monthMid },
    monthlyLines,
    breakEven: {
      unitsPerDay,
      revenuePerDay: Math.round((revenuePerMonth / days) / 5) * 5,
      revenuePerMonth,
      avgTicket,
      margin,
    },
    permit: {
      verified: Boolean(stateEntry),
      low: permitRange.low,
      high: permitRange.high,
    },
  };
}

/** The default scenario used for the home page lead, snapshot, and calculator. */
export const HOME_INPUT = {
  path: 'used',
  unit: 'truck',
  cuisine: 'taco',
  state: 'AZ',
  commissary: false,
};

export const HOME_PATHS = ['used', 'new', 'trailer', 'diy'];

/**
 * Every figure the home page is allowed to print, computed from the model.
 * The keys the page renders and the set the price check enforces both come
 * from this one function, so a hand-written amount cannot slip through.
 */
export function homePageFigures(model) {
  const scenarios = Object.fromEntries(
    HOME_PATHS.map((path) => [
      path,
      computeNumbers(model, { ...HOME_INPUT, path }),
    ]),
  );

  const defaultScenario = scenarios[HOME_INPUT.path];
  const permits = statePermitRange(model);

  const amounts = new Set();
  const add = (value) => {
    if (Number.isFinite(value)) amounts.add(Math.round(value));
  };

  for (const scenario of Object.values(scenarios)) {
    add(scenario.total.low);
    add(scenario.total.mid);
    add(scenario.total.high);
    add(scenario.monthly.low);
    add(scenario.monthly.mid);
    add(scenario.monthly.high);
    for (const line of scenario.lines) {
      add(line.low);
      add(line.high);
    }
    for (const line of scenario.monthlyLines) {
      add(line.low);
      add(line.high);
    }
  }

  add(permits.low);
  add(permits.high);
  add(model.assumptions.avg_ticket);

  return { scenarios, defaultScenario, permits, amounts };
}
