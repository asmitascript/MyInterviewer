import request from "supertest";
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

describe("POST /auth/register", () => {
  test("registers a new user successfully", async () => {
    const res = await request(app).post("/auth/register").send(validUser);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("User successfully registered");
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.firstName).toBe(validUser.firstName);
    expect(res.body.user.password).toBeUndefined();
  });

  test("stores the password hashed, not as plain text", async () => {
    await request(app).post("/auth/register").send(validUser);

    const saved = await User.findOne({ email: validUser.email });
    expect(saved).not.toBeNull();
    expect(saved.password).not.toBe(validUser.password);
    expect(saved.password.startsWith("$2")).toBe(true); // bcrypt hash prefix
  });

  test("rejects a duplicate email with 409", async () => {
    await request(app).post("/auth/register").send(validUser);
    const res = await request(app).post("/auth/register").send(validUser);

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toBe("User already exists");
  });

  test("rejects a missing field with 400", async () => {
    const { lastName, ...incomplete } = validUser;
    const res = await request(app).post("/auth/register").send(incomplete);

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors[0].field).toBe("lastName");
  });

  test("rejects an invalid email with 400", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, email: "not-an-email" });

    expect(res.statusCode).toBe(400);
  });

  test("rejects a password shorter than 8 characters with 400", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, password: "short" });

    expect(res.statusCode).toBe(400);
  });

  test("rejects a first name shorter than 3 characters with 400", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, firstName: "Al" });

    expect(res.statusCode).toBe(400);
  });
});