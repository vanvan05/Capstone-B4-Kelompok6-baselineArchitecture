import http from 'k6/http';
import { check } from 'k6';

function randomIntBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const ACCOUNT_ID = __ENV.ACCOUNT_ID || '77584660-63ad-413c-b186-9eceb1c35fc9';
const TARGET_ID = __ENV.TARGET_ID || '28e4aecf-2954-46e4-8a61-f7a77dbe8b4b';

export const options = {
    scenarios: {
        uji_beban_normal: {
            executor: 'constant-arrival-rate',
            rate: 30000,
            timeUnit: '1h',     // ~8 RPS, kondisi normal harian
            duration: '5m',
            preAllocatedVUs: 1200,
            maxVUs: 1500,
        },
    },
};

export default function () {
    const rand = Math.random();
    const randomUser = randomIntBetween(1, 1500);

    if (rand < 0.33) {
        const res = http.post(`${BASE_URL}/login`, JSON.stringify({
            username: `user_${randomUser}`,
            password: `password_${randomUser}`,
        }), { headers: { 'Content-Type': 'application/json' } });

        check(res, { 'login OK': (r) => r.status === 200 });

    } else if (rand < 0.66) {
        const res = http.get(`${BASE_URL}/accounts/${ACCOUNT_ID}`);
        check(res, { 'cek_saldo OK': (r) => r.status === 200 });

    } else {
        const res = http.post(`${BASE_URL}/transactions`, JSON.stringify({
            from_account_id: ACCOUNT_ID,
            to_account_id: TARGET_ID,
            amount: 10,
        }), { headers: { 'Content-Type': 'application/json' } });

        check(res, { 'transfer OK': (r) => r.status === 200 });
    }
}