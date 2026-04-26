import http from 'k6/http';
import { check } from 'k6';
import { Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const RATE = Number(__ENV.RATE) || 100;
const DURATION = __ENV.DURATION || '3m';

const ACCOUNT_ID = __ENV.ACCOUNT_ID || '77584660-63ad-413c-b186-9eceb1c35fc9';
const TARGET_ID = __ENV.TARGET_ID || '28e4aecf-2954-46e4-8a61-f7a77dbe8b4b';

// 🔥 Custom error metrics per endpoint
const errorBalance = new Rate('error_balance');
const errorTrxRead = new Rate('error_trx_read');
const errorTrxWrite = new Rate('error_trx_write');

export let options = {
  scenarios: {
    mixed: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      duration: DURATION,
      preAllocatedVUs: 100,
      maxVUs: 300,
    },
  },

  // // Threshold (opsional tapi bagus buat laporan)
  // thresholds: {
  //   error_balance: ['rate < 0.01'],
  //   error_trx_read: ['rate < 0.01'],
  //   error_trx_write: ['rate < 0.05'],
  // },
};

export default function () {
  const r = Math.random();

  // 70% BALANCE
  if (r < 0.7) {
    const res = http.get(`${BASE_URL}/accounts/${ACCOUNT_ID}`, {
      tags: { endpoint: 'balance' },
    });

    const ok = res.status === 200;

    errorBalance.add(!ok);

    check(res, {
      'balance 200': () => ok,
    });

  // 20% TRANSACTION READ
  } else if (r < 0.9) {
    const res = http.get(
      `${BASE_URL}/transactions?account_id=${ACCOUNT_ID}`,
      { tags: { endpoint: 'trx_read' } }
    );

    const ok = res.status === 200;

    errorTrxRead.add(!ok);

    check(res, {
      'trx_read 200': () => ok,
    });

  // 10% TRANSACTION WRITE
  } else {
    const payload = JSON.stringify({
      from_account_id: ACCOUNT_ID,
      to_account_id: TARGET_ID,
      amount: 1000,
    });

    const res = http.post(`${BASE_URL}/transactions`, payload, {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'trx_write' },
    });

    const ok = res.status === 200 || res.status === 201;

    errorTrxWrite.add(!ok);

    check(res, {
      'trx_write 2xx': () => ok,
    });
  }
}