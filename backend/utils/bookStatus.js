import Book from "../models/Book.js";

export const deriveBookStatus = (count) =>
  Number(count) > 0 ? "Available" : "Out of Stock";

export const syncBookStatus = async (bookId) => {
  const book = await Book.findById(bookId).select("bookCountAvailable");
  if (!book) return null;
  const status = deriveBookStatus(book.bookCountAvailable);
  await Book.updateOne({ _id: book._id }, { $set: { bookStatus: status } });
  return status;
};

export const withDerivedStatus = (book) => {
  if (!book) return book;
  const source =
    typeof book.toObject === "function" ? book.toObject() : { ...book };
  return {
    ...source,
    bookStatus: deriveBookStatus(source.bookCountAvailable),
  };
};
