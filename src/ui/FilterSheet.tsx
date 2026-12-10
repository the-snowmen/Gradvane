// On a phone: the order of the list and the check box, in a sheet of their own over the page.

import { useEffect, useId, useRef } from 'react'

import { orderKey, orderName, type Order } from '../lib/order'

export function FilterSheet({ open, onClose, orders, order, onOrder, hideName, hide, onHide, shown }: {
  open: boolean
  onClose: () => void
  /** The orders this list offers. */
  orders: readonly Order[]
  order: Order
  onOrder: (order: Order) => void
  /** "Hide schools without pay", or the same for all majors. */
  hideName: string
  hide: boolean
  onHide: (hide: boolean) => void
  /** How many schools the list shows as it is set. */
  shown: number
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const name = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      className="filters"
      ref={ref}
      aria-labelledby={name}
      onClose={onClose}
      // A press on the shade around the sheet closes it.
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className="filters__body">
        <h2 id={name}>Filter and sort</h2>
        <fieldset>
          <legend>Sort by</legend>
          {orders.map((choice) => (
            <label key={orderKey(choice)} className="filters__opt">
              <span>{orderName(choice)}</span>
              <input type="radio" name="order" checked={orderKey(choice) === orderKey(order)} onChange={() => onOrder(choice)} />
            </label>
          ))}
        </fieldset>
        <label className="filters__opt filters__switch">
          <span>{hideName}</span>
          <input type="checkbox" role="switch" checked={hide} onChange={(event) => onHide(event.target.checked)} />
        </label>
        <button type="button" className="btn btn--primary btn--wide" onClick={onClose}>
          {shown === 1 ? 'Show 1 school' : `Show ${shown.toLocaleString('en-US')} schools`}
        </button>
      </div>
    </dialog>
  )
}
