import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const RATE = Number(__ENV.RATE) || 50;
const DURATION = __ENV.DURATION || '1m';
const ACCOUNT_ID = __ENV.ACCOUNT_ID || '77584660-63ad-413c-b186-9eceb1c35fc9';

export let options = {
  scenarios: {
    trx_read: {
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
  const res = http.get(
    `${BASE_URL}/transactions?account_id=${ACCOUNT_ID}`,
    { tags: { endpoint: 'trx_read' } }
  );

  check(res, {
    'trx_read 200': (r) => r.status === 200,
  });
}