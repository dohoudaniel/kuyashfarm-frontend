/**
 * A count at the start of a heading, as Ejiro writes them: "Four Products.",
 * "Five Stages." The headings count the list under them, so a record with
 * three steps never sits under "Five".
 */
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

export function countWord(count: number): string {
  return WORDS[count] ?? String(count);
}
