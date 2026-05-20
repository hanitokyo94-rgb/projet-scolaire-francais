'use strict';
/**
 * Load Test Script — Phase 5, Cloud DB Migration
 * Simulates concurrent API load against the dorx server health + metrics endpoints.
 *
 * Usage:
 *   node scripts/ops/load-test.js [baseUrl] [concurrency] [requests]
 *
 * Defaults: http://localhost:3000  concurrency=10  requests=200
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

const BASE_URL  = process.argv[2] || 'http://localhost:3000';
const CONCURRENCY = parseInt(process.argv[3] || '10', 10);
const TOTAL_REQUESTS = parseInt(process.argv[4] || '200', 10);

const ENDPOINTS = [
    '/healthz',
    '/readyz',
    '/metrics',
    '/api/guilds',
];

let completed = 0;
let errors = 0;
const latencies = [];
const start = Date.now();

function request(url) {
    return new Promise((resolve) => {
        const t0 = Date.now();
        const parsed = new URL(url);
        const lib = parsed.protocol === 'https:' ? https : http;
        const req = lib.get(url, { timeout: 5000 }, (res) => {
            res.resume();
            res.on('end', () => resolve({ status: res.statusCode, ms: Date.now() - t0 }));
        });
        req.on('error', () => resolve({ status: 0, ms: Date.now() - t0 }));
        req.on('timeout', () => { req.destroy(); resolve({ status: 0, ms: Date.now() - t0 }); });
    });
}

async function worker(id) {
    while (completed + errors < TOTAL_REQUESTS) {
        const endpoint = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
        const url = BASE_URL + endpoint;
        const { status, ms } = await request(url);
        latencies.push(ms);
        if (status >= 200 && status < 500) {
            completed++;
        } else {
            errors++;
        }
        if ((completed + errors) % 50 === 0) {
            process.stdout.write(`  [worker ${id}] done=${completed} err=${errors}\n`);
        }
    }
}

function percentile(arr, p) {
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * p / 100)] || 0;
}

async function main() {
    console.log(`\nLoad test: ${BASE_URL}`);
    console.log(`Concurrency=${CONCURRENCY}  Total=${TOTAL_REQUESTS}\n`);

    const workers = Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1));
    await Promise.all(workers);

    const elapsed = ((Date.now() - start) / 1000).toFixed(2);
    const rps = (TOTAL_REQUESTS / parseFloat(elapsed)).toFixed(1);

    console.log('\n=== Results ===');
    console.log(`  Duration   : ${elapsed}s`);
    console.log(`  Req/sec    : ${rps}`);
    console.log(`  Completed  : ${completed}`);
    console.log(`  Errors     : ${errors}`);
    console.log(`  p50 latency: ${percentile(latencies, 50)}ms`);
    console.log(`  p95 latency: ${percentile(latencies, 95)}ms`);
    console.log(`  p99 latency: ${percentile(latencies, 99)}ms`);
    console.log(`  max latency: ${Math.max(...latencies)}ms`);

    if (errors > TOTAL_REQUESTS * 0.05) {
        console.error('\n[FAIL] Error rate > 5%');
        process.exit(1);
    } else {
        console.log('\n[PASS] Error rate within threshold');
    }
}

main().catch((e) => { console.error(e); process.exit(1); });
