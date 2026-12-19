import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import { connect, clearDatabase, closeDatabase } from "./setup.js";
import { createAdmin, tokenFor } from "./helpers.js";
import { calculateAgeFromDob, todayApiDate } from "../utils/dateHelpers.js";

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

  it("registers a public member, ignores isAdmin and never returns the password", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, isAdmin: true });
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("student@test.com");
    expect(res.body.password).toBeUndefined();
    expect(res.body.isAdmin).toBe(false);
  });

  it("derives age from date of birth instead of trusting the request body", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        admissionId: "ADM999",
        email: "derived-age@test.com",
        age: 99,
        dob: "01/01/2000",
      });
    expect(res.status).toBe(200);
    expect(res.body.age).toBe(calculateAgeFromDob("01/01/2000"));
  });

  it("rejects a date of birth that implies an age under 1 year", async () => {
    const todayString = todayApiDate();
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        ...validUser,
        admissionId: "ADM998",
        email: "newborn@test.com",
        age: 20,
        dob: todayString,
      });
    expect(calculateAgeFromDob(todayString)).toBe(0);
    expect(res.status).toBe(400);
  });

  it("signs in with valid credentials, hides password and returns a token", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/auth/signin")
      .send({ admissionId: "ADM001", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.userFullName).toBe("Test Student");
    expect(res.body.password).toBeUndefined();
    expect(typeof res.body.token).toBe("string");

    const protectedRes = await request(app)
      .get("/api/users/allmembers")
      .set("Authorization", `Bearer ${res.body.token}`);
    expect(protectedRes.status).toBe(403);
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

  it("blocks unauthenticated and non-admin access to private routes", async () => {
    const noAuth = await request(app).get("/api/users/allmembers");
    expect(noAuth.status).toBe(401);

    const member = await request(app).post("/api/auth/register").send(validUser);
    const memberToken = tokenFor(member.body);
    const memberAuth = await request(app)
      .get("/api/users/allmembers")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(memberAuth.status).toBe(403);
  });

  it("allows admins to create members and other admins only with a valid admin token", async () => {
    const { token } = await createAdmin();
    const adminRes = await request(app)
      .post("/api/auth/register")
      .set("Authorization", `Bearer ${token}`)
      .send({
        ...validUser,
        admissionId: "ADM777",
        email: "member777@test.com",
        isAdmin: true,
      });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.isAdmin).toBe(false);

    const secondAdmin = await request(app)
      .post("/api/auth/register-admin")
      .set("Authorization", `Bearer ${token}`)
      .send({
        userType: "Staff",
        userFullName: "Second Admin",
        employeeId: "EMP777",
        age: 31,
        gender: "Other",
        dob: "01/01/1993",
        address: "Library",
        mobileNumber: 7777777777,
        email: "secondadmin@test.com",
        password: "password123",
      });
    expect(secondAdmin.status).toBe(200);
    expect(secondAdmin.body.isAdmin).toBe(true);

    const noAuthAdmin = await request(app)
      .post("/api/auth/register-admin")
      .send(validUser);
    expect(noAuthAdmin.status).toBe(401);
  });
});
