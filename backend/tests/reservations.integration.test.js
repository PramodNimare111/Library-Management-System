import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import { connect, clearDatabase, closeDatabase } from "./setup.js";
import User from "../models/User.js";
import Book from "../models/Book.js";
import BookTransaction from "../models/BookTransaction.js";
import ReserveRequest from "../models/ReserveRequest.js";
import { dueDateFor, formatDate } from "../utils/dateHelpers.js";
import { createAdmin, authHeader, tokenFor } from "./helpers.js";

beforeAll(async () => await connect());
let adminToken;
beforeEach(async () => {
  ({ token: adminToken } = await createAdmin());
});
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
    .set(authHeader(tokenFor({ _id: userId, isAdmin: false })))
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
      .set(authHeader(adminToken));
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

    const allRes = await request(app).get("/api/reservations/all").set(authHeader(adminToken));
    expect(allRes.status).toBe(200);
    const firstRow = allRes.body.find((row) => row._id === firstReq.body._id);
    const secondRow = allRes.body.find((row) => row._id === secondReq.body._id);
    expect(firstRow.pendingForBook).toBe(2);
    expect(firstRow.bookCountAvailable).toBe(1);
    expect(firstRow.isOverbooked).toBe(false);
    expect(secondRow.isOverbooked).toBe(true);

    const approveFirst = await request(app)
      .put(`/api/reservations/${firstReq.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveFirst.status).toBe(200);

    const approveSecond = await request(app)
      .put(`/api/reservations/${secondReq.body._id}/approve`)
      .set(authHeader(adminToken));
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
      .set(authHeader(adminToken));
    expect(approveRes.status).toBe(200);

    const issueRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .set(authHeader(adminToken));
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
      .set(authHeader(adminToken));
    expect(secondIssue.status).toBe(400);
  });

  it("cannot issue before approval or before the reservation date", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const future = dateStr(1);

    const createRes = await requestReservation(book._id, member._id, future);

    const whilePending = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .set(authHeader(adminToken));
    expect(whilePending.status).toBe(400);
    expect(whilePending.body).toMatch(/Approve/i);

    await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .set(authHeader(adminToken));

    const tooEarly = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .set(authHeader(adminToken));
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
      .set(authHeader(adminToken));

    await User.findByIdAndUpdate(member._id, {
      $set: { points: -100, fineDue: 500 },
    });

    const issueRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .set(authHeader(adminToken));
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
      .set(authHeader(adminToken)).send({ bookId: book._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: issueDate,
      });

    expect(res.status).toBe(200);
    expect(res.body.toDate).toBe(dueDateFor(issueDate));

    const bookAfter = await Book.findById(book._id);
    expect(bookAfter.bookCountAvailable).toBe(1);
  });

  it("always issues from the current date without needing a date from the client", async () => {
    const first = await createMember();
    const firstBook = await createBook(2);
    const today = dateStr(0);

    /* No date supplied at all */
    const withoutDate = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: firstBook._id.toString(),
        borrowerId: first._id.toString(),
        transactionType: "Issued",
      });
    expect(withoutDate.status).toBe(200);
    expect(withoutDate.body.fromDate).toBe(today);
    expect(withoutDate.body.toDate).toBe(dueDateFor(today));

    /* A stale date from the client is ignored too */
    const second = await createMember();
    const secondBook = await createBook(2);
    const withOldDate = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: secondBook._id.toString(),
        borrowerId: second._id.toString(),
        transactionType: "Issued",
        fromDate: dateStr(-5),
      });
    expect(withOldDate.status).toBe(200);
    expect(withOldDate.body.fromDate).toBe(today);
    expect(withOldDate.body.toDate).toBe(dueDateFor(today));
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
      .set(authHeader(adminToken)).send({ transactionStatus: "Completed" });
    expect(returnRes.status).toBe(200);

    let borrower = await User.findById(member._id);
    expect(borrower.points).toBe(-100);
    expect(borrower.fineDue).toBe(500);

    /* Issuing is blocked by the unpaid fine */
    const blockedIssue = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: otherBook._id.toString(),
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
      .set(authHeader(adminToken));
    expect(payRes.status).toBe(200);
    expect(payRes.body.user.fineDue).toBe(0);
    expect(payRes.body.user.finePaid).toBe(500);

    const allowedIssue = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: otherBook._id.toString(),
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

describe("one issued and one reserved per member", () => {
  it("allows one issued and one reserved at the same time and blocks extras", async () => {
    const member = await createMember();
    const issuedBook = await createBook(2);
    const reservedBook = await createBook(2);
    const extraBook = await createBook(2);
    const today = dateStr(0);

    const issueRes = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: issuedBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(issueRes.status).toBe(200);

    const reserveRes = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: reservedBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Reserved",
        fromDate: today,
      });
    expect(reserveRes.status).toBe(200);

    /* A second issued book is blocked */
    const secondIssue = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: extraBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(secondIssue.status).toBe(400);
    expect(secondIssue.body).toMatch(/already has an issued book/i);
    expect((await Book.findById(extraBook._id)).bookCountAvailable).toBe(2);

    /* A second reserved book is blocked */
    const secondReserve = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: extraBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Reserved",
        fromDate: today,
      });
    expect(secondReserve.status).toBe(400);
    expect(secondReserve.body).toMatch(/already has a reserved book/i);
    expect((await Book.findById(extraBook._id)).bookCountAvailable).toBe(2);
  });

  it("allows only one pending/approved reservation request per member", async () => {
    const member = await createMember();
    const firstBook = await createBook(2);
    const secondBook = await createBook(2);
    const today = dateStr(0);

    const firstReq = await requestReservation(firstBook._id, member._id, today);
    expect(firstReq.status).toBe(200);

    const secondReq = await requestReservation(secondBook._id, member._id, today);
    expect(secondReq.status).toBe(400);
    expect(secondReq.body).toMatch(/already have a pending reservation request/i);

    await request(app)
      .put(`/api/reservations/${firstReq.body._id}/approve`)
      .set(authHeader(adminToken));

    /* While a reservation is active, direct admin reserving another book is blocked */
    const adminReserve = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: secondBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Reserved",
        fromDate: today,
      });
    expect(adminReserve.status).toBe(400);
    expect(adminReserve.body).toMatch(/already has a reserved book/i);

    /* Legacy second pending request cannot be approved while one book is reserved */
    const legacyRequest = await ReserveRequest.create({
      bookId: secondBook._id,
      userId: member._id,
      bookName: secondBook.bookName,
      borrowerName: member.userFullName,
      reserveDate: today,
      status: "Pending",
    });
    const approveLegacy = await request(app)
      .put(`/api/reservations/${legacyRequest._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveLegacy.status).toBe(400);
    expect(approveLegacy.body).toMatch(/already has a reserved book/i);
  });

  it("allows reserving while another book is issued (reserve then issue)", async () => {
    const member = await createMember();
    const firstBook = await createBook(2);
    const secondBook = await createBook(2);
    const today = dateStr(0);

    const createRes = await requestReservation(firstBook._id, member._id, today);
    expect(createRes.status).toBe(200);
    const approveRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveRes.status).toBe(200);

    const issueRes = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: secondBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(issueRes.status).toBe(200);
    expect((await Book.findById(secondBook._id)).bookCountAvailable).toBe(1);
  });
});

describe("issuing from an ongoing reservation in Add Transaction", () => {
  it("converts the existing Reserved transaction instead of taking another copy", async () => {
    const member = await createMember();
    const book = await createBook(2);
    const today = dateStr(0);

    const createRes = await requestReservation(book._id, member._id, today);
    expect(createRes.status).toBe(200);
    const approveRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveRes.status).toBe(200);
    const reservedTxnId = approveRes.body.transaction._id;

    const issueRes = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: book._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.convertedFromReservation).toBe(true);
    expect(issueRes.body._id).toBe(reservedTxnId);
    expect(issueRes.body.transactionType).toBe("Issued");
    expect(issueRes.body.fromDate).toBe(today);
    expect(issueRes.body.toDate).toBe(dueDateFor(today));

    /* Still only the reserved copy is held (no second deduction) */
    expect((await Book.findById(book._id)).bookCountAvailable).toBe(1);
    expect((await ReserveRequest.findById(createRes.body._id)).status).toBe("Fulfilled");
    expect(
      await BookTransaction.countDocuments({ borrowerId: member._id.toString() })
    ).toBe(1);
  });

  it("blocks issuing reserved or new books when the member already has an issued book", async () => {
    const member = await createMember();
    const issuedBook = await createBook(2);
    const reservedBook = await createBook(2);
    const today = dateStr(0);

    const issueRes = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: issuedBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(issueRes.status).toBe(200);

    const createRes = await requestReservation(reservedBook._id, member._id, today);
    expect(createRes.status).toBe(200);
    const approveRes = await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .set(authHeader(adminToken));
    expect(approveRes.status).toBe(200);

    /* Add Transaction Issue for the reserved book is blocked */
    const convertInAdd = await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: reservedBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    expect(convertInAdd.status).toBe(400);
    expect(convertInAdd.body).toMatch(/already has an issued book/i);

    /* Reservations tab Issue Book is blocked */
    const issueFromReservations = await request(app)
      .put(`/api/reservations/${createRes.body._id}/issue`)
      .set(authHeader(adminToken));
    expect(issueFromReservations.status).toBe(400);
    expect(issueFromReservations.body).toMatch(/already has an issued book/i);

    /* Return tab / update-transaction convert path is blocked */
    const convertInReturn = await request(app)
      .put(`/api/transactions/update-transaction/${approveRes.body.transaction._id}`)
      .set(authHeader(adminToken)).send({ transactionType: "Issued" });
    expect(convertInReturn.status).toBe(400);
    expect(convertInReturn.body).toMatch(/already has an issued book/i);

    /* Reservation copy is still held and request still Approved */
    expect((await Book.findById(reservedBook._id)).bookCountAvailable).toBe(1);
    expect((await ReserveRequest.findById(createRes.body._id)).status).toBe("Approved");
  });

  it("reports borrower reservation limits in the admin reservation list", async () => {
    const member = await createMember();
    const issuedBook = await createBook(2);
    const reservedBook = await createBook(2);
    const today = dateStr(0);

    await request(app)
      .post("/api/transactions/add-transaction")
      .set(authHeader(adminToken)).send({ bookId: issuedBook._id.toString(),
        borrowerId: member._id.toString(),
        transactionType: "Issued",
        fromDate: today,
      });
    const createRes = await requestReservation(reservedBook._id, member._id, today);
    await request(app)
      .put(`/api/reservations/${createRes.body._id}/approve`)
      .set(authHeader(adminToken));

    const allRes = await request(app).get("/api/reservations/all").set(authHeader(adminToken));
    expect(allRes.status).toBe(200);
    const row = allRes.body.find((item) => item._id === createRes.body._id);
    expect(row.borrowerHasIssued).toBe(true);
    expect(row.borrowerActiveIssued).toBe(1);
    expect(row.borrowerActiveReserved).toBe(1);
  });
});
