export type NetworkScenarioId =
  | 'normal'
  | 'empty'
  | 'slow'
  | 'out_of_order'
  | 'server_error'
  | 'query_error'
  | 'submit_timeout_after_save'
  | 'submit_unavailable';

export interface NetworkScenarioConfig {
  id: NetworkScenarioId;
  label: string;
  description: string;
}

export const NETWORK_SCENARIOS: NetworkScenarioConfig[] = [
  {
    id: 'normal',
    label: 'Normal (200 OK)',
    description: 'Standard low-latency responses with seeded fixtures.',
  },
  {
    id: 'empty',
    label: 'Empty Lists',
    description: 'Returns empty ranking and match history pages.',
  },
  {
    id: 'slow',
    label: 'Slow Network (1800ms)',
    description: 'Simulates high latency on all API requests.',
  },
  {
    id: 'out_of_order',
    label: 'Out-of-Order Responses',
    description: 'Page 1 responds slower than Page 2 to verify stale-response protection.',
  },
  {
    id: 'query_error',
    label: 'Query Failure (500)',
    description: 'Fails GET /ranking and GET /history while keeping match submission working.',
  },
  {
    id: 'server_error',
    label: 'Full Outage (503)',
    description: 'All ranking and history endpoints return HTTP 503.',
  },
  {
    id: 'submit_timeout_after_save',
    label: 'Submit Timeout After Save',
    description: 'Persists the match on the server but times out (504), testing idempotent retry.',
  },
  {
    id: 'submit_unavailable',
    label: 'Submit Unavailable (503)',
    description: 'Fails POST /matches without saving so user can retry after recovery.',
  },
];

const SCENARIO_STORAGE_KEY = 'pirate_battle:msw_scenario:v1';
const LATENCY_OVERRIDE_KEY = 'pirate_battle:msw_latency_ms:v1';

export function getActiveScenario(): NetworkScenarioId {
  try {
    const val = localStorage.getItem(SCENARIO_STORAGE_KEY) as NetworkScenarioId | null;
    if (val && NETWORK_SCENARIOS.some((s) => s.id === val)) {
      return val;
    }
  } catch {
    // ignore
  }
  return 'normal';
}

export function setActiveScenario(scenario: NetworkScenarioId): void {
  localStorage.setItem(SCENARIO_STORAGE_KEY, scenario);
  window.dispatchEvent(new CustomEvent('msw:scenario-change', { detail: scenario }));
}

export function getLatencyOverrideMs(): number | null {
  try {
    const raw = localStorage.getItem(LATENCY_OVERRIDE_KEY);
    if (raw !== null && raw !== '') {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function setLatencyOverrideMs(ms: number | null): void {
  if (ms === null) {
    localStorage.removeItem(LATENCY_OVERRIDE_KEY);
  } else {
    localStorage.setItem(LATENCY_OVERRIDE_KEY, String(ms));
  }
}
