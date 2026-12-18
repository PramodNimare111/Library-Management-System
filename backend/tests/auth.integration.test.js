import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import { connect, clearDatabase, closeDatabase } from "./setup.js";

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await closeDatabase());

describe("POST /api/auth", () => {
  const validUser = {
    userType: "Student",
    userFullName: "Test Student",
    admissionId: "ADM001",
    age: 20,
    gender: "Male",
    dob: "01/01/2006",
    address: "Test Address",
    mobileNumber: 9999999999,
    email: "student@test.com",
    password: "password123",
  };

  it("registers a user and never returns the password", async () => {
    const res = await request(app).post("/api/auth/register").send(validUser);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("student@test.com");
    expect(res.body.password).toBeUndefined();
  });

  it("signs in with valid credentials and hides password", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/auth/signin")
      .send({ admissionId: "ADM001", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.userFullName).toBe("Test Student");
    expect(res.body.password).toBeUndefined();
  });

  it("rejects wrong password with 400", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/auth/signin")
      .send({ admissionId: "ADM001", password: "wrong" });
    expect(res.status).toBe(400);
  });

  it("rejects unknown user with 404", async () => {
    const res = await request(app)
      .post("/api/auth/signin")
      .send({ admissionId: "NOPE", password: "password123" });
    expect(res.status).toBe(404);
  });
});