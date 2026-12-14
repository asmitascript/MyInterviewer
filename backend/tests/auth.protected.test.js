import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app.js";
import User from "../models/user.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

beforeAll(async () => {
  await connectTestDb();
}, 60000);

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
}, 60000);

const validUser = {
  firstName: "Asmita",
  lastName: "Sharma",
  email: "asmita@example.com",
  password: "password123",
};

// Registers and logs in. The agent keeps the token cookie, like a browser.
const loggedInAgent = async () => {
  const agent = request.agent(app);
  await agent.post("/auth/register").send(validUser);
  await agent
    .post("/auth/login")
    .send({ email: validUser.email, password: validUser.password });
  return agent;
};

describe("GET /auth/me (protected route)", () => {
  test("returns the user when logged in", async () => {
    const agent = await loggedInAgent();
    const res = await agent.get("/auth/me");

    expect(res.statusCode).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.password).toBeUndefined();
  });

  test("rejects a request without a token with 401", async () => {
    const res = await request(app).get("/auth/me");

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Not authenticated");
  });

  test("rejects a garbage token with 401", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", "token=not-a-real-token");

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid or expired token");
  });

  test("rejects an expired token with 401", async () => {
    const agent = await loggedInAgent();
    const user = await User.findOne({ email: validUser.email });
    const expired = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: -10,
    });

    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", `token=${expired}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid or expired token");
  });

  test("rejects a valid token whose user was deleted with 401", async () => {
    const agent = await loggedInAgent();
    await User.deleteMany({});

    const res = await agent.get("/auth/me");

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("User not found");
  });
});

describe("POST /auth/logout", () => {
  test("clears the token cookie when logged in", async () => {
    const agent = await loggedInAgent();
    const res = await agent.post("/auth/logout");

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Logout successful");
    const cookies = res.headers["set-cookie"];
    expect(cookies.some((c) => c.startsWith("token=;"))).toBe(true);
  });

  test("cannot access /auth/me after logging out", async () => {
    const agent = await loggedInAgent();
    await agent.post("/auth/logout");
    const res = await agent.get("/auth/me");

    expect(res.statusCode).toBe(401);
  });

  test("rejects logout without a token with 401", async () => {
    const res = await request(app).post("/auth/logout");

    expect(res.statusCode).toBe(401);
  });
});