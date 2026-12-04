import model from '../../data/cost-model.json';
import { computeNumbers } from './cost-math.js';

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

export function compute(input: CalcInput): CalcResult {
  const numbers = computeNumbers(model, input);
  const stateEntry = (model.permits.by_state as Record<string, { note: string; source: { url: string } }>)[
    input.state
  ];
  const stateName = STATES.find(([abbr]) => abbr === input.state)?.[1] ?? input.state;

  const lineCopy: Record<string, { label: string; hint: string }> = {
    vehicle: {
      label: input.path === 'trailer' ? 'Trailer' : 'Vehicle',
      hint:
        input.path === 'used'
          ? 'Used, running or near-running'
          : input.path === 'new'
            ? 'New chassis or turnkey build'
            : input.path === 'diy'
              ? 'Shell or box truck'
              : 'New or used concession trailer',
    },
    buildout: {
      label: 'Build-out',
      hint:
        input.path === 'used'
          ? 'Refresh, wrap, mechanical fixes'
          : input.path === 'new'
            ? 'Fit-out extras beyond the builder spec'
            : input.path === 'diy'
              ? 'Fabrication, plumbing, electric, hood'
              : 'Interior fit-out and wrap',
    },
    equipment: { label: 'Kitchen equipment', hint: 'Cooking line, refrigeration, sinks, POS' },
    permits: {
      label: 'Permits & licenses',
      hint: stateEntry ? `Uses verified ${stateName} figures` : 'National median; your city sets the final number',
    },
    insurance: { label: 'Insurance prepay', hint: 'First three months, not the full year' },
    inventory: { label: 'Opening inventory', hint: 'Food, packaging, smallwares' },
    deposits: {
      label: 'Deposits & site setup',
      hint: input.commissary ? 'Commissary deposit and site fees' : 'Commissary access, parking, utilities',
    },
  };

  const monthlyCopy: Record<string, { label: string; hint: string }> = {
    commissary: {
      label: 'Commissary',
      hint: input.commissary ? 'Existing membership' : 'Kitchen access and dumping',
    },
    fuel: { label: 'Fuel & propane', hint: 'Service days plus generator' },
    maintenance: { label: 'Maintenance', hint: 'Repairs, tires, service' },
    insurance: { label: 'Insurance', hint: 'Monthly equivalent' },
  };

  const lines: CostLine[] = numbers.lines.map((line) => ({ ...line, ...lineCopy[line.key] }));
  const monthlyLines: CostLine[] = numbers.monthlyLines.map((line) => ({ ...line, ...monthlyCopy[line.key] }));

  return {
    input,
    lines,
    total: numbers.total,
    monthly: numbers.monthly,
    monthlyLines,
    breakEven: numbers.breakEven,
    state: {
      verified: numbers.permit.verified,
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
