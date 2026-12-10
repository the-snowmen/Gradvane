// Hands the browser a file that was made on the page.

/** Save text as a file with a name. Nothing leaves the browser. */
export function saveText(name: string, text: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // The browser has taken the file by the time this runs.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
