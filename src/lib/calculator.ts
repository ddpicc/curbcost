import model from '../../data/cost-model.json';

export type StartPath = 'used' | 'new' | 'diy' | 'trailer';
export type UnitType = 'truck' | 'trailer' | 'kiosk';
export type Cuisine = 'coffee' | 'taco' | 'burger' | 'bbq' | 'pizza' | 'ice_cream' | 'other';

export interface CalcInput {
  path: StartPath;
  unit: UnitType;
  cuisine: Cuisine;
  state: string;
  commissary: boolean;
}

export interface Range {
  low: number;
  high: number;
}

export interface CostLine extends Range {
  key: string;
  label: string;
  hint: string;
}

export interface CalcResult {
  input: CalcInput;
  lines: CostLine[];
  total: Range & { mid: number };
  monthly: Range & { mid: number };
  monthlyLines: CostLine[];
  breakEven: {
    unitsPerDay: number;
    revenuePerDay: number;
    revenuePerMonth: number;
    avgTicket: number;
    margin: number;
  };
  state: {
    verified: boolean;
    name: string;
    note: string;
    sourceUrl: string;
  };
}

export const DEFAULT_INPUT: CalcInput = {
  path: 'used',
  unit: 'truck',
  cuisine: 'taco',
  state: 'AZ',
  commissary: false,
};

export const PATHS: { value: StartPath; title: string; sub: string }[] = [
  { value: 'used', title: 'Used truck', sub: 'turnkey' },
  { value: 'new', title: 'New truck', sub: 'built to order' },
  { value: 'diy', title: 'Buy + build', sub: 'shell + fit-out' },
  { value: 'trailer', title: 'Trailer', sub: 'tow behind' },
];

export const UNITS: { value: UnitType; title: string; sub: string }[] = [
  { value: 'truck', title: 'Truck', sub: 'self-propelled' },
  { value: 'trailer', title: 'Trailer', sub: 'towed' },
  { value: 'kiosk', title: 'Kiosk', sub: 'container / cart' },
];

export const CUISINES: { value: Cuisine; title: string }[] = [
  { value: 'coffee', title: 'Coffee' },
  { value: 'taco', title: 'Tacos' },
  { value: 'burger', title: 'Burgers' },
  { value: 'bbq', title: 'BBQ' },
  { value: 'pizza', title: 'Pizza' },
  { value: 'ice_cream', title: 'Ice cream' },
  { value: 'other', title: 'Other' },
];

export const STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
  ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
  ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
  ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
  ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'],
  ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'],
  ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
] as const;

const round = (value: number) => Math.round(value);

export function compute(input: CalcInput): CalcResult {
  const path = input.path === 'diy' ? model.truck.diy_shell : model.truck[input.path];
  const buildoutKey =
    input.path === 'used'
      ? 'used_refresh'
      : input.path === 'new'
        ? 'new_fitout'
        : input.path === 'diy'
          ? 'diy'
          : 'trailer_fitout';
  const buildout = model.buildout[buildoutKey];
  const equipment = model.equipment[input.cuisine];

  // A trailer purchase already includes a trailer body; the unit-type scale
  // only applies to truck/kiosk conversions.
  const scale = input.path === 'trailer' ? 1 : model.unit_scale.values[input.unit];

  const vehicle = { low: round(path.low * scale), high: round(path.high * scale) };
  const build = { low: round(buildout.low * scale), high: round(buildout.high * scale) };

  const stateEntry = (model.permits.by_state as Record<string, { low: number; high: number; note: string; source: { url: string } }>)[
    input.state
  ];
  const permitRange = stateEntry ?? model.permits.national_median;
  const stateName = STATES.find(([abbr]) => abbr === input.state)?.[1] ?? input.state;

  const months = model.insurance.prepay_months;
  const insurancePrepay = {
    low: round((model.insurance.annual_low / 12) * months),
    high: round((model.insurance.annual_high / 12) * months),
  };
  const inventory = model.inventory;
  const deposits = input.commissary ? model.deposits.with_commissary : model.deposits.without_commissary;

  const lines: CostLine[] = [
    {
      key: 'vehicle',
      label: input.path === 'trailer' ? 'Trailer' : 'Vehicle',
      hint: input.path === 'used' ? 'Used, running or near-running' : input.path === 'new' ? 'New chassis or turnkey build' : input.path === 'diy' ? 'Shell or box truck' : 'New or used concession trailer',
      ...vehicle,
    },
    {
      key: 'buildout',
      label: 'Build-out',
      hint: input.path === 'used' ? 'Refresh, wrap, mechanical fixes' : input.path === 'new' ? 'Fit-out extras beyond the builder spec' : input.path === 'diy' ? 'Fabrication, plumbing, electric, hood' : 'Interior fit-out and wrap',
      ...build,
    },
    {
      key: 'equipment',
      label: 'Kitchen equipment',
      hint: 'Cooking line, refrigeration, sinks, POS',
      low: equipment.low,
      high: equipment.high,
    },
    {
      key: 'permits',
      label: 'Permits & licenses',
      hint: stateEntry ? `Uses verified ${stateName} figures` : 'National median; your city sets the final number',
      low: permitRange.low,
      high: permitRange.high,
    },
    {
      key: 'insurance',
      label: 'Insurance prepay',
      hint: 'First three months, not the full year',
      ...insurancePrepay,
    },
    {
      key: 'inventory',
      label: 'Opening inventory',
      hint: 'Food, packaging, smallwares',
      ...inventory,
    },
    {
      key: 'deposits',
      label: 'Deposits & site setup',
      hint: input.commissary ? 'Commissary deposit and site fees' : 'Commissary access, parking, utilities',
      ...deposits,
    },
  ];

  const low = lines.reduce((sum, line) => sum + line.low, 0);
  const high = lines.reduce((sum, line) => sum + line.high, 0);

  const commissary = input.commissary
    ? model.monthly_fixed.commissary_existing
    : model.monthly_fixed.commissary;

  const monthlyLines: CostLine[] = [
    { key: 'commissary', label: 'Commissary', hint: input.commissary ? 'Existing membership' : 'Kitchen access and dumping', ...commissary },
    { key: 'fuel', label: 'Fuel & propane', hint: 'Service days plus generator', ...model.monthly_fixed.fuel },
    { key: 'maintenance', label: 'Maintenance', hint: 'Repairs, tires, service', ...model.monthly_fixed.maintenance },
    { key: 'insurance', label: 'Insurance', hint: 'Monthly equivalent', ...model.monthly_fixed.insurance },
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
    input,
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
    state: {
      verified: Boolean(stateEntry),
      name: stateName,
      note: stateEntry
        ? stateEntry.note
        : 'No verified state figure yet, so this uses the national median. Local health department fees still apply.',
      sourceUrl: stateEntry ? stateEntry.source.url : '/food-truck-permit-cost/',
    },
  };
}

export function inputsFromParams(params: URLSearchParams): CalcInput {
  const path = params.get('p');
  const unit = params.get('u');
  const cuisine = params.get('c');
  const state = params.get('s');
  const commissary = params.get('m');

  return {
    path: PATHS.some((item) => item.value === path) ? (path as StartPath) : DEFAULT_INPUT.path,
    unit: UNITS.some((item) => item.value === unit) ? (unit as UnitType) : DEFAULT_INPUT.unit,
    cuisine: CUISINES.some((item) => item.value === cuisine) ? (cuisine as Cuisine) : DEFAULT_INPUT.cuisine,
    state: STATES.some(([abbr]) => abbr === state) ? (state as string) : DEFAULT_INPUT.state,
    commissary: commissary === '1',
  };
}

export function paramsFromInputs(input: CalcInput): URLSearchParams {
  return new URLSearchParams({
    p: input.path,
    u: input.unit,
    c: input.cuisine,
    s: input.state,
    m: input.commissary ? '1' : '0',
  });
}
