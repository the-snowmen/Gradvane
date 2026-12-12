import type { RefObject } from 'react'

import { useSize } from '../lib/useSize'

const MIN = 640
const MAX = 960
const MAP_SPACE = 360

/** Drag or use the arrow keys. Double click or Enter to return to the automatic width. */
export function PanelDivider({ stage, width, onWidth }: {
  stage: RefObject<HTMLDivElement | null>
  width: number
  onWidth: (next: number | null) => void
}) {
  const { width: available } = useSize(stage)
  const max = Math.min(MAX, available - MAP_SPACE)
  if (max <= MIN) return null
  const adjust = (value: number) => onWidth(Math.round(Math.max(MIN, Math.min(max, value))))
  return (
    <div
      role="separator"
      className="divider"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Results panel width"
      aria-valuemin={MIN}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      title="Drag or use arrow keys to resize. Double-click or press Enter to reset."
      onDoubleClick={() => onWidth(null)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') adjust(width - 20)
        else if (event.key === 'ArrowRight') adjust(width + 20)
        else if (event.key === 'Home') adjust(MIN)
        else if (event.key === 'End') adjust(max)
        else if (event.key === 'Enter') onWidth(null)
        else return
        event.preventDefault()
      }}
      onPointerDown={(event) => {
        if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) adjust(event.clientX)
      }}
    />
  )
}
