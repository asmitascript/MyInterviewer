import { startTestServer } from "./setup.js";

const t = await startTestServer();
console.log("Server running at:", t.baseUrl);
console.log("Session id:", t.sessionId);

const res = await fetch(`${t.baseUrl}/auth/me`, { headers: { Cookie: t.cookie } });
console.log("GET /auth/me status:", res.status);
console.log("Body:", await res.json());

await t.stop();
console.log("Stopped cleanly");