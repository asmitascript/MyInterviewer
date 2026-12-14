import autocannon from "autocannon";
import fs from "node:fs";
import { startTestServer } from "./setup.js";

const MINUTES = Number(process.argv[2]) || 15;
const RATE = 300; // requests per second, steady
const USERS = 50;

const percentile = (sorted, p) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0;

const t = await startTestServer();
const headers = { Cookie: t.cookie };

const startTime = Date.now();
let bucket = { latencies: [], ok: 0, bad: 0 };
let lastCpu = process.cpuUsage();
let lastWall = process.hrtime.bigint();
const rows = [];

const instance = autocannon({
  url: t.baseUrl,
  connections: USERS,
  duration: MINUTES * 60,
  overallRate: RATE,
  requests: [
    { method: "GET", path: "/auth/me", headers },
    { method: "GET", path: `/api/interview/${t.sessionId}`, headers },
  ],
});

instance.on("response", (client, statusCode, resBytes, responseTime) => {
  bucket.latencies.push(responseTime);
  if (statusCode >= 200 && statusCode < 300) bucket.ok++;
  else bucket.bad++;
});
instance.on("reqError", () => {
  bucket.bad++;
});

const snapshot = () => {
  if (global.gc) global.gc(); // so heap shows what is really retained
  const mem = process.memoryUsage();
  const cpu = process.cpuUsage(lastCpu);
  const now = process.hrtime.bigint();
  const wallMicros = Number(now - lastWall) / 1000;

  const lat = bucket.latencies.sort((a, b) => a - b);
  const total = bucket.ok + bucket.bad;
  rows.push({
    minute: rows.length + 1,
    requests: total,
    "avg ms": +(lat.reduce((a, b) => a + b, 0) / (lat.length || 1)).toFixed(1),
    "p95 ms": +percentile(lat, 95).toFixed(1),
    "p99 ms": +percentile(lat, 99).toFixed(1),
    "error %": total ? +((bucket.bad / total) * 100).toFixed(2) : 0,
    "proc CPU %": +(((cpu.user + cpu.system) / wallMicros) * 100).toFixed(1),
    "RSS MB": Math.round(mem.rss / 1048576),
    "heap MB": Math.round(mem.heapUsed / 1048576),
  });
  console.log(
    `min ${rows.length}/${MINUTES}  RSS ${rows.at(-1)["RSS MB"]} MB  heap ${rows.at(-1)["heap MB"]} MB  p95 ${rows.at(-1)["p95 ms"]} ms  err ${rows.at(-1)["error %"]}%`
  );

  bucket = { latencies: [], ok: 0, bad: 0 };
  lastCpu = process.cpuUsage();
  lastWall = now;
};

console.log(`Soak test: ${MINUTES} min at ~${RATE} req/s, ${USERS} connections`);
console.log(global.gc ? "GC is exposed: heap numbers are post-GC." : "Tip: run with --expose-gc for cleaner heap numbers.");

const timer = setInterval(snapshot, 60000);
await instance;
clearInterval(timer);
if (bucket.ok + bucket.bad > 0) snapshot(); // last partial minute

console.log("\n=== SOAK TEST RESULTS (per minute) ===");
console.table(rows);

const first = rows[0];
const last = rows[rows.length - 1];
const totalReq = rows.reduce((a, r) => a + r.requests, 0);
console.log("\n=== SUMMARY ===");
console.log(`Duration: ${((Date.now() - startTime) / 60000).toFixed(1)} min, total requests: ${totalReq}`);
console.log(`RSS: ${first["RSS MB"]} -> ${last["RSS MB"]} MB (${last["RSS MB"] - first["RSS MB"]} MB change)`);
console.log(`Heap: ${first["heap MB"]} -> ${last["heap MB"]} MB (${last["heap MB"] - first["heap MB"]} MB change)`);
console.log(`P95: ${first["p95 ms"]} -> ${last["p95 ms"]} ms`);
console.log(`Max error % in any minute: ${Math.max(...rows.map((r) => r["error %"]))}`);

fs.writeFileSync("loadtest/soak-results.json", JSON.stringify(rows, null, 2));
console.log("Saved to loadtest/soak-results.json");

await t.stop();
process.exit(0);