import autocannon from "autocannon";
import fs from "node:fs";
import { startTestServer } from "./setup.js";

const DURATION = 15; // seconds per run
const CONNECTION_LEVELS = [150, 200, 300];

const percentile = (sorted, p) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0;

const runOne = async ({ name, url, connections, duration, method = "GET", headers = {}, body }) => {
  const latencies = [];
  let success = 0;
  let failed = 0;

  const instance = autocannon({
    url,
    connections,
    duration,
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  instance.on("response", (client, statusCode, resBytes, responseTime) => {
    latencies.push(responseTime);
    if (statusCode >= 200 && statusCode < 300) success++;
    else failed++;
  });

  const result = await instance;
  // Timeouts may also be counted inside `errors`, so take the larger one to avoid double counting
  const networkErrors = Math.max(result.errors, result.timeouts);
  latencies.sort((a, b) => a - b);

  const total = success + failed + networkErrors;
  const avg = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);

  return {
    scenario: name,
    users: connections,
    requests: total,
    "req/sec": Math.round(result.requests.average),
    "avg ms": +avg.toFixed(1),
    "p95 ms": +percentile(latencies, 95).toFixed(1),
    "p99 ms": +percentile(latencies, 99).toFixed(1),
    "success %": +((success / total) * 100).toFixed(2),
    "error %": +(((failed + networkErrors) / total) * 100).toFixed(2),
    timeouts: result.timeouts,
  };
};

const t = await startTestServer();
const jsonHeaders = { "Content-Type": "application/json" };

const scenarios = [
  { name: "GET / (health)", url: `${t.baseUrl}/` },
  { name: "GET /auth/me (auth + DB)", url: `${t.baseUrl}/auth/me`, headers: { Cookie: t.cookie } },
  {
    name: "GET /api/interview/:id (auth + authorize + DB)",
    url: `${t.baseUrl}/api/interview/${t.sessionId}`,
    headers: { Cookie: t.cookie },
  },
  {
    name: "POST /auth/login (bcrypt)",
    url: `${t.baseUrl}/auth/login`,
    method: "POST",
    headers: jsonHeaders,
    body: { email: t.email, password: t.password },
  },
];

console.log("Warming up...");
await runOne({ ...scenarios[1], connections: 10, duration: 3 });

const rows = [];
for (const scenario of scenarios) {
  for (const connections of CONNECTION_LEVELS) {
    console.log(`Running: ${scenario.name} with ${connections} users...`);
    rows.push(await runOne({ ...scenario, connections, duration: DURATION }));
    await new Promise((r) => setTimeout(r, 2000)); // let the server settle between runs
  }
}

console.log("\n=== STRESS TEST RESULTS ===");
console.table(rows);

fs.writeFileSync("loadtest/stress-results.json", JSON.stringify(rows, null, 2));
console.log("Saved to loadtest/stress-results.json");

await t.stop();
process.exit(0);