import request from "supertest";
import app from "../app.js";

test("jest runs", () => {
  expect(1 + 1).toBe(2);
});

test("GET / returns health message", async () => {
  const res = await request(app).get("/");
  expect(res.statusCode).toBe(200);
  expect(res.body.success).toBe(true);
});