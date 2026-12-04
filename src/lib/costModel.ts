import model from '../../data/cost-model.json';
import { computeNumbers, homePageFigures, HOME_INPUT, HOME_PATHS } from './cost-math.js';
import type { Cuisine, StartPath } from './calculator';

export interface ScenarioInput {
  path: StartPath;
  cuisine: Cuisine;
  state: string;
  commissary: boolean;
}

/**
 * Build-time scenario for the home page. One function feeds the lead sentence,
 * the no-JS range table, and the calculator's default result, so the three
 * places cannot drift apart.
 */
export function computeScenario(input: ScenarioInput) {
  return computeNumbers(model, { ...input, unit: 'truck' });
}

export const HOME_SCENARIO: ScenarioInput = {
  path: HOME_INPUT.path as StartPath,
  cuisine: HOME_INPUT.cuisine as Cuisine,
  state: HOME_INPUT.state,
  commissary: HOME_INPUT.commissary,
};

export const homeFigures = homePageFigures(model);
