import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app.js";
import User from "../models/user.js";
import InterviewSession from "../models/interviewSession.js";
import generateQuestion from "../utils/generateQuestions.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

// Only the question generator is needed for the "start interview" test
jest.mock("../utils/generateQuestions.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));

beforeAll(async () => {
  await connectTestDb();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
}, 60000);

beforeEach(() => {
  generateQuestion.mockResolvedValue({ question: "What is a REST API?" });
});

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  console.log.mockRestore();
  console.error.mockRestore();
  await disconnectTestDb();
}, 60000);

const userData = (firstName, email) => ({
  firstName,
  lastName: "Tester",
  email,
  password: "password123",
});

// Registers and logs in. Returns the agent, the user, and the raw "token=..." cookie.
const loginAs = async (firstName, email) => {
  const agent = request.agent(app);
  await agent.post("/auth/register").send(userData(firstName, email));
  const res = await agent
    .post("/auth/login")
    .send({ email, password: "password123" });
  const user = await User.findOne({ email });
  const cookie = res.headers["set-cookie"][0].split(";")[0];
  return { agent, user, cookie, loginRes: res };
};

const getMe = (cookie) => request(app).get("/auth/me").set("Cookie", cookie);
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

describe("Token attacks", () => {
  test("rejects a token signed with the wrong secret", async () => {
    const { user } = await loginAs("Alice", "alice@example.com");
    const forged = jwt.sign({ userId: user._id }, "not-the-real-secret", {
      expiresIn: "1h",
    });

    const res = await getMe(`token=${forged}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid or expired token");
  });

  test("rejects a token whose payload was edited to impersonate another user", async () => {
    const alice = await loginAs("Alice", "alice@example.com");
    const bobby = await loginAs("Bobby", "bobby@example.com");
    const [header, , signature] = alice.cookie.replace("token=", "").split(".");
    const forgedPayload = b64({ userId: bobby.user._id.toString() });

    const res = await getMe(`token=${header}.${forgedPayload}.${signature}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid or expired token");
  });

  test("rejects an unsigned token (alg: none)", async () => {
    const { user } = await loginAs("Alice", "alice@example.com");
    const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64({
      userId: user._id.toString(),
    })}.`;

    const res = await getMe(`token=${unsigned}`);

    expect(res.statusCode).toBe(401);
  });

  test("rejects a correctly signed token with a malformed userId", async () => {
    const forged = jwt.sign({ userId: "not-an-object-id" }, process.env.JWT_SECRET);

    const res = await getMe(`token=${forged}`);

    expect(res.statusCode).toBe(401);
  });

  test("rejects a correctly signed token with no userId", async () => {
    const forged = jwt.sign({}, process.env.JWT_SECRET);

    const res = await getMe(`token=${forged}`);

    expect(res.statusCode).toBe(401);
  });

  test("does not accept the token in an Authorization header (cookie only)", async () => {
    const { cookie } = await loginAs("Alice", "alice@example.com");

    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${cookie.replace("token=", "")}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Not authenticated");
  });

  test("KNOWN LIMITATION: a copied token still works after logout (stateless JWT)", async () => {
    const alice = await loginAs("Alice", "alice@example.com");
    await alice.agent.post("/auth/logout");

    const res = await getMe(alice.cookie);

    // Documents current behavior. If you add token revocation, change this to 401.
    expect(res.statusCode).toBe(200);
  });
});

describe("Injection and mass assignment", () => {
  test("ignores extra fields like role, isAdmin and _id at registration", async () => {
    const forcedId = "507f1f77bcf86cd799439011";
    const res = await request(app)
      .post("/auth/register")
      .send({
        ...userData("Alice", "alice@example.com"),
        role: "admin",
        isAdmin: true,
        _id: forcedId,
      });

    expect(res.statusCode).toBe(200);
    const saved = await User.findOne({ email: "alice@example.com" }).lean();
    expect(saved.role).toBeUndefined();
    expect(saved.isAdmin).toBeUndefined();
    expect(saved._id.toString()).not.toBe(forcedId);
  });

  test("blocks a NoSQL injection object in the login email", async () => {
    await loginAs("Alice", "alice@example.com");

    const res = await request(app)
      .post("/auth/login")
      .send({ email: { $ne: null }, password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  test("blocks a NoSQL injection object in the register email", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...userData("Alice", "x@example.com"), email: { $gt: "" } });

    expect(res.statusCode).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test("rejects passwords over 72 characters (bcrypt ignores the rest)", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...userData("Alice", "alice@example.com"), password: "a".repeat(73) });

    expect(res.statusCode).toBe(400);
  });

  test("cannot start an interview for another user by sending their userId", async () => {
    const alice = await loginAs("Alice", "alice@example.com");
    const bobby = await loginAs("Bobby", "bobby@example.com");

    const res = await alice.agent.post("/api/interview/start").send({
      role: "Backend Developer",
      experience: "junior",
      difficulty: "easy",
      interviewType: "Technical",
      userId: bobby.user._id.toString(),
    });

    expect(res.statusCode).toBe(201);
    const saved = await InterviewSession.findById(res.body.sessionId);
    expect(saved.userId.toString()).toBe(alice.user._id.toString());
    expect(await InterviewSession.countDocuments({ userId: bobby.user._id })).toBe(0);
  });
});

describe("Cookie flags", () => {
  test("login cookie is HttpOnly and SameSite=Strict", async () => {
    const { loginRes } = await loginAs("Alice", "alice@example.com");
    const header = loginRes.headers["set-cookie"][0];

    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");
  });

  test("login cookie is Secure in production mode", async () => {
    const agent = request.agent(app);
    await agent.post("/auth/register").send(userData("Alice", "alice@example.com"));

    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const res = await agent
        .post("/auth/login")
        .send({ email: "alice@example.com", password: "password123" });
      expect(res.headers["set-cookie"][0]).toContain("Secure");
    } finally {
      process.env.NODE_ENV = original;
    }
  });
});

describe("CORS", () => {
  test("allows the configured frontend origin with credentials", async () => {
    const res = await request(app).get("/").set("Origin", "http://localhost:5173");

    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
  });

  test("does not allow an unknown origin", async () => {
    const res = await request(app).get("/").set("Origin", "http://evil.example.com");

    expect(res.headers["access-control-allow-origin"]).not.toBe("http://evil.example.com");
  });
});

describe("Request body limits", () => {
  test("rejects an oversized body with 413", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "a@example.com", password: "x".repeat(200000) });

    expect(res.statusCode).toBe(413);
  });

  test("rejects malformed JSON with 400", async () => {
    const res = await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send("{ not valid json");

    expect(res.statusCode).toBe(400);
  });
});