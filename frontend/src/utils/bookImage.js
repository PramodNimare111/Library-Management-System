/* Fallback cover used when a book has no image URL */
export const PLACEHOLDER_COVER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='150' height='220'>" +
      "<rect width='100%' height='100%' fill='#d9d9d9'/>" +
      "<text x='50%' y='50%' font-family='Arial' font-size='14' fill='#666' text-anchor='middle'>No Cover</text>" +
      "</svg>"
  );

export const bookCover = (book) => (book && book.image ? book.image : PLACEHOLDER_COVER);
