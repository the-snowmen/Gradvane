import { useEffect, useState, type RefObject } from 'react'

/** The inner size of an element, kept up to date as it changes. Zero until it is drawn, and while it is hidden. */
export function useSize(ref: RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const watch = new ResizeObserver(() => setSize((now) => (now.width === box.clientWidth && now.height === box.clientHeight ? now : { width: box.clientWidth, height: box.clientHeight })))
    watch.observe(box)
    return () => watch.disconnect()
  }, [ref])
  return size
}
