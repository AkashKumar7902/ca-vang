// The one place the product's name is written. Everything else imports it,
// so a rename the night before the deadline costs one edit.
export const BRAND = {
  /** The goldfish, and the product. */
  name: "Cá Vàng",
  /** For file names, share codes and places that cannot hold diacritics. */
  nameAscii: "Ca Vang",
  /** English handle used beside the Vietnamese name. */
  english: "Goldfish",
  tagline: {
    vi: "Bạn học não cá vàng. Em dạy gì, bạn ấy biết nấy.",
    en: "The classmate with a goldfish memory. It knows only what you teach it.",
  },
} as const;
