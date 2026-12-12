import { useEffect, useRef, useState } from 'react'

/** The address is still available to select and copy when clipboard access is blocked. */
export function useCopyLink() {
  const [copied, setCopied] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!copied) return
    const done = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(done)
  }, [copied])

  const copy = async () => {
    const url = location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
      if (!dialog.current || !input.current) return
      input.current.value = url
      dialog.current.showModal()
      input.current.select()
    }
  }

  const fallback = (
    <dialog ref={dialog} className="copy-link" aria-label="Copy link manually">
      <form method="dialog">
        <label>
          Copy this link manually
          <input ref={input} className="input" readOnly onFocus={(event) => event.target.select()} />
        </label>
        <button type="submit" className="btn">Close</button>
      </form>
    </dialog>
  )
  return { copy, copied, fallback }
}
