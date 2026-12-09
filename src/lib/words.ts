// Splitting and comparing the words of names and of what a person types.

/** Lower case, without accents, with "and" for "&". */
export function plain(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').replaceAll(/['’.]/g, '').replaceAll('&', ' and ').toLowerCase()
}

/** The words of a text, in plain form. */
export const wordsOf = (text: string): string[] => plain(text).match(/[a-z0-9]+/g) ?? []

/** How many letters differ between two words, swapped neighbors counting once. Stops looking over `most`. */
export function lettersOff(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1
  let older: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1)
    }
    if (Math.min(...row) > most) return most + 1
    older = previous
    previous = row
  }
  return previous[b.length]
}

/** Whether a word starts with what was typed, give or take a typing mistake. Short words must match. */
export function nearlyStarts(word: string, typed: string): boolean {
  const most = typed.length >= 8 ? 2 : typed.length >= 4 ? 1 : 0
  if (most === 0) return word.startsWith(typed)
  // A mistake is rarely in the first letter, and allowing one there finds unrelated words.
  if (word[0] !== typed[0]) return false
  for (let length = typed.length - most; length <= Math.min(word.length, typed.length + most); length++) {
    if (lettersOff(word.slice(0, length), typed, most) <= most) return true
  }
  return false
}

/** "accounting" from "Accounting", but "American Indian/Native American languages" stays. */
export const lowerFirst = (name: string): string => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name)
