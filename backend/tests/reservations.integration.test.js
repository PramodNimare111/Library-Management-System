import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import { connect, clearDatabase, closeDatabase } from "./setup.js";
import User from "../models/User.js";
import Book from "../models/Book.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { dueDateFor, formatDate } from "../utils/dateHelpers.js";

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await closeDatabase());

const dateStr = (daysFromNow) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + daysFromNow);
  return formatDate(date);
};

let userSeq = 0;
const createMember = (overrides = {}) => {
  userSeq++;
  return User.create({
    userType: "Student",
    userFullName: `Test Student ${userSeq}`,
    admissionId: `ADM90${userSeq}`,
    age: 20,
    gender: "Male",
    dob: "01/01/2006",
    address: "Test Address",
    mobileNumber: 9999999900 + userSeq,
    email: `student${userSeq}@test.com`,
    password: "password123",
    ...overrides,
  });
};

let bookSeq = 0;
const createBook = (bookCountAvailable = 2) => {
  bookSeq++;
  return Book.create({
    bookName: `Test Book ${bookSeq}`,
    author: "Test Author",
    bookCountAvailable,
  });
};

const requestReservation = (bookId, userId, reserveDate) =>
  request(app)
    .post("/api/reservations/request")
    .send({ bookId: bookId.toString(), userId: userId.toString(), reserveDate });

describe("reservations with a single date", () => {
  it("accepts one reservation date and approval sets the 10 day due date", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const reserveDate = dateStr(2);

    const createRes = await requestReservation(book._id, member._id, reserveDate);
    expect(createRes.status).toBe(200);
    expect(createRes.body.reserveDate).toBe(reserveDate);
    expect(createRes.body.fromDate).toBeUndefined();

    const approveRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .send({ isAdmin: true });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.transaction.fromDate).toBe(reserveDate);
    expect(approveRes.body.transaction.toDate).toBe(dueDateFor(reserveDate));

    const bookAfter = await Book.findById(book._id);
    expect(bookAfter.bookCountAvailable).toBe(1);

    const savedRequest = await ReserveRequest.findById(createRes.body._id);
    expect(savedRequest.status).toBe("Approved");
    expect(savedRequest.transactionId.toString()).toBe(
      approveRes.body.transaction._id.toString()
    );
  });

  it("rejects a reservation date in the past", async () => {
    const member = await createMember();
    const book = await createBook(1);
    const res = await requestReservation(book._id, member._id, dateStr(-1));
    expect(res.status).toBe(400);
    expect(res.body).toMatch(/past/i);
  });

  it("reports overbooking and stops approvals once copies run out", async () => {
    const first = await createMember();
    const second = await createMember();
    const book = await createBook(1);
    const reserveDate = dateStr(1);

    const firstReq = await requestReservation(book._id, first._id, reserveDate);
    await new Promise((resolve) => setTimeout(resolve, 15));
    const secondReq = await requestReservation(book._id, second._id, reserveDate);
    expect(firstReq.status).toBe(200);
    expect(secondReq.status).toBe(200);

    const allRes = await request(app).get("/api/reservations/all");
    expect(allRes.status).toBe(200);
    const firstRow = allRes.body.find((row) => row._id === firstReq.body._id);
    const secondRow = allRes.body.find((row) => row._id === secondReq.body._id);
    expect(firstRow.pendingForBook).toBe(2);
    expect(firstRow.bookCountAvailable).toBe(1);
    expect(firstRow.isOverbooked).toBe(false);
    expect(secondRow.isOverbooked).toBe(true);

    const approveFirst = await request(app)
      .put(`/api/reservations/${firstReq.body._id}/approve`)
      .send({ isAdmin: true });
    expect(approveFirst.status).toBe(200);

    const approveSecond = await request(app)
      .put(`/api/reservations/${secondReq.body._id}/approve`)
      .send({ isAdmin: true });
    expect(approveSecond.status).toBe(400);
    expect(approveSecond.body).toMatch(/No copies available/i);
  });
});

describe("issuing a reserved book", () => {
  it("issues an approved reservation on its reservation date with a 10 day due date", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const today = dateStr(0);

    const createRes = await requestReservation(book._id, member._id, today);
    expect(createRes.status).toBe(200);

    const approveRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .send({ isAdmin: true });
    expect(approveRes.status).toBe(200);

    const issueRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .send({ isAdmin: true });
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.request.status).toBe("Fulfilled");
    expect(issueRes.body.transaction.transactionType).toBe("Issued");
    expect(issueRes.body.transaction.fromDate).toBe(today);
    expect(issueRes.body.transaction.toDate).toBe(dueDateFor(today));

    const bookAfter = await Book.findById(book._id);
    expect(bookAfter.bookCountAvailable).toBe(1);

    const savedRequest = await ReserveRequest.findById(createRes.body._id);
    expect(savedRequest.status).toBe("Fulfilled");

    /* Already issued -> cannot issue again */
    const secondIssue = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .send({ isAdmin: true });
    expect(secondIssue.status).toBe(400);
  });

  it("cannot issue before approval or before the reservation date", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const future = dateStr(1);

    const createRes = await requestReservation(book._id, member._id, future);

    const whilePending = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .send({ isAdmin: true });
    expect(whilePending.status).toBe(400);
    expect(whilePending.body).toMatch(/Approve/i);

    await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .send({ isAdmin: true });

    const tooEarly = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .send({ isAdmin: true });
    expect(tooEarly.status).toBe(400);
    expect(tooEarly.body).toContain(future);

    const savedRequest = await ReserveRequest.findById(createRes.body._id);
    expect(savedRequest.status).toBe("Approved");
    const transaction = await BookTransaction.findById(savedRequest.transactionId);
    expect(transaction.transactionType).toBe("Reserved");
  });

  it("blocks issuing when the borrower has an unpaid fine", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const today = dateStr(0);

    const createRes = await requestReservation(book._id, member._id, today);
    await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .send({ isAdmin: true });

    await User.findByIdAndUpdate(member._id, {
      $set: { points: -100, fineDue: 500 },
    });

    const issueRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .send({ isAdmin: true });
    expect(issueRes.status).toBe(403);
    expect(issueRes.body).toMatch(/unpaid fine/i);
  });
});

describe("reservation expiry", () => {
  it("releases the held copy when the book is not collected by the reservation date", async () => {
    const member = await createMember();
    const book = await createBook(0);
    const pastDate = dateStr(-1);

    const transaction = await BookTransaction.create({
      bookId: book._id.toString(),
      borrowerId: member._id.toString(),
      bookName: book.bookName,
      borrowerName: member.userFullName,
      transactionType: "Reserved",
      fromDate: pastDate,
      toDate: dueDateFor(pastDate),
      transactionStatus: "Active",
    });
    book.transactions.push(transaction._id);
    await book.save();
    member.activeTransactions.push(transaction._id);
    await member.save();

    const reserveRequest = await ReserveRequest.create({
      bookId: book._id,
      userId: member._id,
      bookName: book.bookName,
      borrowerName: member.userFullName,
      reserveDate: pastDate,
      status: "Approved",
      transactionId: transaction._id,
    });

    /* Any API call runs the expiry check; reading the book refreshes availability */
    const bookRes = await request(app).get(`/api/books/getbook/${book._id}`);
    expect(bookRes.status).toBe(200);
    expect(bookRes.body.bookCountAvailable).toBe(1);

    const refreshedRequest = await ReserveRequest.findById(reserveRequest._id);
    const refreshedTransaction = await BookTransaction.findById(transaction._id);
    const refreshedMember = await User.findById(member._id);

    expect(refreshedRequest.status).toBe("Expired");
    expect(refreshedTransaction.transactionStatus).toBe("Expired");
    expect(refreshedMember.activeTransactions.map(String)).not.toContain(
      transaction._id.toString()
    );
    expect(refreshedMember.prevTransactions.map(String)).toContain(
      transaction._id.toString()
    );
  });
});

describe("points, fines and blocking", () => {
  it("computes a fixed 10 day due date for issued books", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const issueDate = dateStr(0);

    const res = await request(app)
      .post("/api/transactions/add-transaction")
      .send({
        isAdmin: true,
        bookId: book._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: issueDate,
      });

    expect(res.status).toBe(200);
    expect(res.body.toDate).toBe(dueDateFor(issueDate));

    const bookAfter = await Book.findById(book._id);
    expect(bookAfter.bookCountAvailable).toBe(1);
  });

  it("deducts overdue points, charges Rs.500 at -100 and blocks until paid", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const otherBook = await createBook(3);

    /* An issued book whose due date was 10 days ago (one copy is held by it) */
    const overdueTransaction = await BookTransaction.create({
      bookId: book._id.toString(),
      borrowerId: member._id.toString(),
      bookName: book.bookName,
      borrowerName: member.userFullName,
      transactionType: "Issued",
      fromDate: dateStr(-20),
      toDate: dateStr(-10),
      transactionStatus: "Active",
    });
    book.transactions.push(overdueTransaction._id);
    book.bookCountAvailable -= 1;
    await book.save();
    member.activeTransactions.push(overdueTransaction._id);
    await member.save();

    const returnRes = await request(app)
      .put(`/api/transactions/update-transaction/${overdueTransaction._id}`)
      .send({ isAdmin: true, transactionStatus: "Completed" });
    expect(returnRes.status).toBe(200);

    let borrower = await User.findById(member._id);
    expect(borrower.points).toBe(-100);
    expect(borrower.fineDue).toBe(500);

    /* Issuing is blocked by the unpaid fine */
    const blockedIssue = await request(app)
      .post("/api/transactions/add-transaction")
      .send({
        isAdmin: true,
        bookId: otherBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: dateStr(0),
      });
    expect(blockedIssue.status).toBe(403);
    expect(blockedIssue.body).toMatch(/unpaid fine/i);

    /* Reserving is blocked too */
    const blockedReserve = await requestReservation(
      otherBook._id,
      member._id,
      dateStr(1)
    );
    expect(blockedReserve.status).toBe(403);
    expect(blockedReserve.body).toMatch(/unpaid fine/i);

    /* Paying the fine clears the block */
    const payRes = await request(app)
      .put(`/api/users/pay-fine/${member._id}`)
      .send({ userId: member._id.toString() });
    expect(payRes.status).toBe(200);
    expect(payRes.body.user.fineDue).toBe(0);
    expect(payRes.body.user.finePaid).toBe(500);

    const allowedIssue = await request(app)
      .post("/api/transactions/add-transaction")
      .send({
        isAdmin: true,
        bookId: otherBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: dateStr(0),
      });
    expect(allowedIssue.status).toBe(200);

    /* Copy was restored when the overdue book was returned */
    const returnedBook = await Book.findById(book._id);
    expect(returnedBook.bookCountAvailable).toBe(2);
  });
});
