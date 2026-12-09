import { randomInt } from "node:crypto";

// no 0/O, 1/l/I: easy to read out or type from a phone
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** e.g. "kH7p-Qm3x-Z9ta". Given once; the person can change it on My profile (click their name in the sidebar). */
export const tempPassword = () =>
  Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")).join("-");
