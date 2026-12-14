import autocannon from "autocannon";
import os from "node:os";
import fs from "node:fs";
import { startTestServer } from "./setup.js";
import { createMonitor, summarize } from "./monitor.js";

const USERS = 100;
const DURATION = 15; // seconds per phase

const t = await startTestServer();
const jsonHeaders = { "Content-Type": "application/json" };

const phases = [
  { name: "Idle (baseline)", idle: true },
  { name: "GET /auth/me", url: `${t.baseUrl}/auth/me`, headers: { Cookie: t.cookie } },
  {
    name: "GET /api/interview/:id",
    url: `${t.baseUrl}/api/interview/${t.sessionId}`,
    headers: { Cookie: t.cookie },
  },
  {
    name: "POST /auth/login",
    url: `${t.baseUrl}/auth/login`,
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ email: t.email, password: t.password }),
  },
];

console.log(`Machine: ${os.cpus().length} logical CPUs, ${(os.totalmem() / 1073741824).toFixed(1)} GB RAM`);

const rows = [];
for (const phase of phases) {
  console.log(`Monitoring: ${phase.name}...`);
  const monitor = createMonitor(1000);
  monitor.start();

  if (phase.idle) {
    await new Promise((r) => setTimeout(r, 5000));
  } else {
    await autocannon({
      url: phase.url,
      connections: USERS,
      duration: DURATION,
      method: phase.method || "GET",
      headers: phase.headers || {},
      ...(phase.body ? { body: phase.body } : {}),
    });
  }

  const samples = monitor.stop();
  rows.push({ phase: phase.name, ...summarize(samples) });
  await new Promise((r) => setTimeout(r, 2000));
}

console.log(`\n=== CPU AND RAM (${USERS} users, Node process, local) ===`);
console.table(rows);

fs.writeFileSync("loadtest/monitor-results.json", JSON.stringify(rows, null, 2));
console.log("Saved to loadtest/monitor-results.json");

await t.stop();
process.exit(0);