/**
 * Turns the bytes of a chosen file into text.
 *
 * Collection context, client. `File.text()` always reads UTF-8 and replaces what
 * it cannot read, which would spoil the accents of a file saved as Windows-1252
 * without a word.
 *
 * @module collection/import/decode-file
 */

/**
 * @param bytes - the whole file
 * @returns its text; null when it is no text file: a zero byte is in every
 *   `.xlsx` and in UTF-16, and in no CSV this import reads
 */
export function decodeImportText(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
