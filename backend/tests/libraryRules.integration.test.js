import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  afterAll,
} from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import { connect, clearDatabase, closeDatabase } from "./setup.js";
import { createAdmin, authHeader, tokenFor } from "./helpers.js";
import User from "../models/User.js";
import Book from "../models/Book.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { dueDateFor, formatDate } from "../utils/dateHelpers.js";
import { migrateLegacyDates } from "../utils/migrateDates.js";

beforeAll(async () => await connect());
let adminToken;
beforeEach(async () => {
  ({ token: adminToken } = await createAdmin());
});
afterEach(async () => await clearDatabase());
afterAll(async () => await closeDatabase());

const dateStr = (daysFromNow) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysFromNow);
  return formatDate(date);
};

let userSeq = 0;
const createMember = (overrides = {}) => {
  userSeq++;
  return User.create({
    userType: "Student",
    userFullName: `Rules Student ${userSeq}`,
    admissionId: `ADM80${userSeq}`,
    age: 20,
    gender: "Male",
    dob: "01/01/2006",
    address: "Test Address",
    mobileNumber: 9000000000 + userSeq,
    email: `rules${userSeq}@test.com`,
    password: "password123",
    ...overrides,
  });
};

let bookSeq = 0;
const createBook = (bookCountAvailable = 1) => {
  bookSeq++;
  return Book.create({
    bookName: `Rules Book ${bookSeq}`,
    author: "Test Author",
    bookCountAvailable,
  });
};

const reserveAs = (member, bookId, reserveDate) =>
  request(app)
    .post("/api/reservations/request")
    .set(authHeader(tokenFor(member)))
    .send({ bookId: bookId.toString(), reserveDate });

describe("security and public API surface", () => {
  it("requires authentication for private member, book, transaction and reservation routes", async () => {
    const checks = [
      request(app).get("/api/users/allmembers"),
      request(app).get("/api/transactions/all-transactions"),
      request(app).post("/api/books/addbook").send({ bookName: "X", author: "Y", bookCountAvailable: 1 }),
      request(app).post("/api/categories/addcategory").send({ categoryName: "X" }),
      request(app).get("/api/reservations/all"),
      request(app).post("/api/transactions/add-transaction").send({}),
    ];
    const results = await Promise.all(checks);
    results.forEach((res) => expect(res.status).toBe(401));
  });

  it("does not trust a client-supplied isAdmin flag", async () => {
    const res = await request(app)
      .post("/api/books/addbook")
      .send({ isAdmin: true, bookName: "Sneaky", author: "Anon", bookCountAvailable: 1 });
    expect(res.status).toBe(401);
    expect(await Book.countDocuments()).toBe(0);
  });

  it("exposes only aggregate stats and anonymized active holds publicly", async () => {
    const member = await createMember();
    const book = await createBook(1);
    const today = dateStr(0);
    await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken))
      .send({
        bookId: book._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Reserved",
        fromDate: today,
      });

    const stats = await request(app).get("/api/books/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.totalBooks).toBe(1);
    expect(stats.body.totalCopies).toBe(0);
    expect(stats.body.totalMembers).toBe(1);
    expect(stats.body.activeReservations).toBe(1);

    const active = await request(app).get("/api/reservations/active");
    expect(active.status).toBe(200);
    expect(active.body).toHaveLength(1);
    expect(active.body[0].bookName).toBe(book.bookName);
    expect(active.body[0].borrowerName).toBeUndefined();
    expect(active.body[0].borrowerId).toBeUndefined();
  });

  it("restricts self-service reads and writes to the signed-in member", async () => {
    const first = await createMember();
    const second = await createMember();
    const otherProfile = await request(app)
      .get(`/api/users/getuser/${second._id}`)
      .set(authHeader(tokenFor(first)));
    expect(otherProfile.status).toBe(403);

    const selfUpdate = await request(app)
      .put(`/api/users/updateuser/${first._id}`)
      .set(authHeader(tokenFor(first)))
      .send({ userFullName: first.userFullName, points: 10, isAdmin: true });
    expect(selfUpdate.status).toBe(200);
    const stored = await User.findById(first._id);
    expect(stored.isAdmin).toBe(false);
    expect(stored.points).toBe(0);
  });
});

describe("reservation waitlist, cancel and expiry lifecycle", () => {
  it("accepts waitlist requests when no copies are free and enforces queue priority", async () => {
    const first = await createMember();
    const second = await createMember();
    const waitlisted = await createMember();
    const book = await createBook(0);
    const reserveDate = dateStr(1);

    const firstReq = await reserveAs(first, book._id, reserveDate);
    const secondReq = await reserveAs(second, book._id, reserveDate);
    const thirdReq = await reserveAs(waitlisted, book._id, reserveDate);
    expect(firstReq.status).toBe(200);
    expect(secondReq.status).toBe(200);
    expect(thirdReq.status).toBe(200);

    const all = await request(app)
      .get("/api/reservations/all")
      .set(authHeader(adminToken));
    const thirdRow = all.body.find((row) => row._id === thirdReq.body._id);
    expect(thirdRow.isOverbooked).toBe(true);

    /* No copies yet: approval is blocked. One copy frees up, but the second
       request must still wait behind the earlier request. */
    const approveWithNoCopies = await request(app)
      .put(`/api/reservations/${secondReq.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveWithNoCopies.status).toBe(400);
    expect(approveWithNoCopies.body).toMatch(/no copies available/i);

    await Book.findByIdAndUpdate(book._id, { $set: { bookCountAvailable: 1 } });
    const approveSecondEarly = await request(app)
      .put(`/api/reservations/${secondReq.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveSecondEarly.status).toBe(400);
    expect(approveSecondEarly.body).toMatch(/waitlist/i);

    const approveFirst = await request(app)
      .put(`/api/reservations/${firstReq.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveFirst.status).toBe(200);
  });

  it("lets a member cancel a pending request or an approved reservation", async () => {
    const member = await createMember();
    const other = await createMember();
    const book = await createBook(1);
    const today = dateStr(0);

    const pendingReq = await reserveAs(member, book._id, dateStr(1));
    expect(pendingReq.status).toBe(200);

    const forbiddenCancel = await request(app)
      .put(`/api/reservations/${pendingReq.body._id}/cancel`)
      .set(authHeader(tokenFor(other)));
    expect(forbiddenCancel.status).toBe(403);

    const cancelPending = await request(app)
      .put(`/api/reservations/${pendingReq.body._id}/cancel`)
      .set(authHeader(tokenFor(member)));
    expect(cancelPending.status).toBe(200);
    expect(cancelPending.body.request.status).toBe("Cancelled");

    const approvedReq = await reserveAs(member, book._id, today);
    expect(approvedReq.status).toBe(200);
    await request(app)
      .put(`/api/reservations/${approvedReq.body._id}/approve`)
      .set(authHeader(adminToken));
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(0);

    const cancelApproved = await request(app)
      .put(`/api/reservations/${approvedReq.body._id}/cancel`)
      .set(authHeader(tokenFor(member)));
    expect(cancelApproved.status).toBe(200);
    expect(cancelApproved.body.request.status).toBe("Cancelled");
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(1);

    const memberAfter = await User.findById(member._id);
    expect(memberAfter.activeTransactions).toHaveLength(0);
    expect(memberAfter.prevTransactions).toHaveLength(1);
  });

  it("expires pending requests whose reservation date has passed", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const pending = await ReserveRequest.create({
      bookId: book._id,
      userId: member._id,
      bookName: book.bookName,
      borrowerName: member.userFullName,
      reserveDate: dateStr(-1),
      status: "Pending",
    });

    const res = await request(app).get("/api/books/stats");
    expect(res.status).toBe(200);
    const updated = await ReserveRequest.findById(pending._id);
    expect(updated.status).toBe("Expired");
  });
});

describe("transaction integrity and fine rules", () => {
  it("restores the copy when an active transaction is deleted and blocks member writes", async () => {
    const member = await createMember();
    const book = await createBook(1);
    const created = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken))
      .send({
        bookId: book._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
      });
    expect(created.status).toBe(200);
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(0);

    const memberDelete = await request(app)
      .delete(`/api/transactions/remove-transaction/${created.body._id}`)
      .set(authHeader(tokenFor(member)));
    expect(memberDelete.status).toBe(403);

    const deleted = await request(app)
      .delete(`/api/transactions/remove-transaction/${created.body._id}`)
      .set(authHeader(adminToken));
    expect(deleted.status).toBe(200);
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(1);
    expect(
      await BookTransaction.countDocuments({ _id: created.body._id })
    ).toBe(0);
  });

  it("rejects attempts to reassign transaction ownership or borrower ids", async () => {
    const first = await createMember();
    const second = await createMember();
    const book = await createBook(1);
    const created = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken))
      .send({
        bookId: book._id.toString(),
        borrowerId: first._id.toString(),
        transactionType: "Issued",
      });
    expect(created.status).toBe(200);

    const tamper = await request(app)
      .put(`/api/transactions/update-transaction/${created.body._id}`)
      .set(authHeader(adminToken))
      .send({ borrowerId: second._id.toString(), bookId: book._id.toString() });
    expect(tamper.status).toBe(400);
    const stored = await BookTransaction.findById(created.body._id);
    expect(stored.borrowerId).toBe(first._id.toString());
  });

  it("does not recharge the fine or award points on an on-time return after a fine was paid", async () => {
    const member = await createMember({ points: -100, fineDue: 0 });
    const book = await createBook(1);
    book.bookCountAvailable = 0;
    await book.save();
    const today = dateStr(0);
    const active = await BookTransaction.create({
      bookId: book._id.toString(),
      borrowerId: member._id.toString(),
      bookName: book.bookName,
      borrowerName: member.userFullName,
      transactionType: "Issued",
      fromDate: today,
      toDate: dueDateFor(today),
      transactionStatus: "Active",
    });
    await Book.findByIdAndUpdate(book._id, { $push: { transactions: active._id } });
    await User.findByIdAndUpdate(member._id, { $push: { activeTransactions: active._id } });

    const returned = await request(app)
      .put(`/api/transactions/update-transaction/${active._id}`)
      .set(authHeader(adminToken))
      .send({ transactionStatus: "Completed" });
    expect(returned.status).toBe(200);

    const after = await User.findById(member._id);
    expect(after.points).toBe(-100);
    expect(after.fineDue).toBe(0);
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(1);
  });
});

describe("legacy date migration safety", () => {
  it("migrates reservation fromDate without update conflicts and never double-converts", async () => {
    const db = mongoose.connection.db;
    const bookId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    await db.collection("reserverequests").insertOne({
      bookId,
      userId,
      bookName: "Legacy",
      borrowerName: "Legacy Member",
      fromDate: "12/18/2026",
      status: "Pending",
    });
    await db.collection("users").insertOne({
      userFullName: "Legacy Member",
      dob: "01/05/2006",
      email: "legacy@test.com",
      password: "password123",
      mobileNumber: 9000000000,
    });
    await db.collection("booktransactions").insertOne({
      bookId: String(bookId),
      borrowerId: String(userId),
      bookName: "Legacy",
      borrowerName: "Legacy Member",
      transactionType: "Issued",
      fromDate: "12/01/2026",
      toDate: "12/11/2026",
    });

    const first = await migrateLegacyDates();
    expect(first.alreadyMigrated).toBe(false);

    const req = await db.collection("reserverequests").findOne({ bookId });
    expect(req.reserveDate).toBe("18/12/2026");
    expect(req.fromDate).toBeUndefined();
    expect(req.dateFormatVersion).toBe(1);

    const user = await db.collection("users").findOne({ email: "legacy@test.com" });
    expect(user.dob).toBe("05/01/2006");

    const txn = await db.collection("booktransactions").findOne({ bookId: String(bookId) });
    expect(txn.fromDate).toBe("01/12/2026");
    expect(txn.toDate).toBe("11/12/2026");

    const second = await migrateLegacyDates();
    expect(second.alreadyMigrated).toBe(true);
    const reqAfter = await db.collection("reserverequests").findOne({ bookId });
    expect(reqAfter.reserveDate).toBe("18/12/2026");
    const txnAfter = await db.collection("booktransactions").findOne({ bookId: String(bookId) });
    expect(txnAfter.fromDate).toBe("01/12/2026");
  });
});
