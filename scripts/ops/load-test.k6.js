import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('error_rate');
const apiDuration = new Trend('api_duration');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:1096';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || 'test-token';

const HEADERS = {
  'Authorization': `Bearer ${AUTH_TOKEN}`,
  'Content-Type': 'application/json',
};

export const options = {
  scenarios: {
    baseline: {
      executor: 'constant-arrival-rate',
      rate: 100,
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 50,
      maxVUs: 200,
      tags: { scenario: 'baseline' },
      exec: 'baselineScenario',
    },
    peak: {
      executor: 'constant-arrival-rate',
      rate: 1000,
      timeUnit: '1s',
      duration: '60s',
      preAllocatedVUs: 200,
      maxVUs: 500,
      startTime: '6m',
      tags: { scenario: 'peak' },
      exec: 'baselineScenario',
    },
    ai_burst: {
      executor: 'per-vu-iterations',
      vus: 50,
      iterations: 1,
      startTime: '8m',
      tags: { scenario: 'ai_burst' },
      exec: 'aiScenario',
    },
  },
  thresholds: {
    'http_req_duration{scenario:baseline}': ['p(99)<300'],
    'http_req_duration{scenario:peak}': ['p(99)<800'],
    'error_rate{scenario:baseline}': ['rate<0.001'],
    'error_rate{scenario:peak}': ['rate<0.005'],
  },
};

export function baselineScenario() {
  const meRes = http.get(`${BASE_URL}/api/me`, {
    headers: HEADERS,
    tags: { name: 'api_me' },
  });
  check(meRes, { 'me status < 500': (r) => r.status < 500 });
  errorRate.add(meRes.status >= 500 ? 1 : 0);
  apiDuration.add(meRes.timings.duration);

  const guildsRes = http.get(`${BASE_URL}/api/guilds`, {
    headers: HEADERS,
    tags: { name: 'api_guilds' },
  });
  check(guildsRes, { 'guilds status < 500': (r) => r.status < 500 });
  errorRate.add(guildsRes.status >= 500 ? 1 : 0);

  sleep(0.01);
}

export function aiScenario() {
  const res = http.post(
    `${BASE_URL}/api/ai/message`,
    JSON.stringify({
      message: 'Hello, this is a load test message',
      guildId: 'test-guild',
    }),
    { headers: HEADERS, tags: { name: 'ai_message' }, timeout: '30s' }
  );
  check(res, { 'ai status < 500': (r) => r.status < 500 });
  errorRate.add(res.status >= 500 ? 1 : 0);
}
