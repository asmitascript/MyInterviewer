import request from "supertest";
import app from "../app.js";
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

// Create a user before each login test
beforeEach(async () => {
  await request(app).post("/auth/register").send(validUser);
});

describe("POST /auth/login", () => {
  test("logs in with correct credentials and sets a token cookie", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Login successful");
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.password).toBeUndefined();

    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.startsWith("token="))).toBe(true);
    expect(cookies.some((c) => c.includes("HttpOnly"))).toBe(true);
  });

  test("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: validUser.email, password: "wrongpassword" });

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid email or password");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  test("rejects an unknown email with 401", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "nobody@example.com", password: "password123" });

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe("Invalid email or password");
  });

  test("rejects a missing password with 400", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: validUser.email });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Validation failed");
  });
});