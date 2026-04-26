import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const RATE = Number(__ENV.RATE) || 30;
const DURATION = __ENV.DURATION || '1m';

const ACCOUNT_ID = __ENV.ACCOUNT_ID || '77584660-63ad-413c-b186-9eceb1c35fc9';
const TARGET_ID = __ENV.TARGET_ID || '28e4aecf-2954-46e4-8a61-f7a77dbe8b4b';

export let options = {
  scenarios: {
    trx_write: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      duration: DURATION,
      preAllocatedVUs: 50,
      maxVUs: 200,
    },
  },
};

export default function () {
  const payload = JSON.stringify({
    from_account_id: ACCOUNT_ID,
    to_account_id: TARGET_ID,
    amount: 1000,
  });

  const res = http.post(`${BASE_URL}/transactions`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { endpoint: 'trx_write' },
  });

  check(res, {
    'trx_write 2xx': (r) => r.status === 200 || r.status === 201,
  });
}