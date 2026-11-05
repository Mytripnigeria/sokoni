import { useState, type FormEvent } from 'react'

import { Button, Field, Modal } from './ui'

/** Asks for a short reason or note, then runs the action. Stays open if the action fails. */
export function ReasonDialog({
  open,
  title,
  label,
  confirmLabel,
  required = true,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  label: string
  confirmLabel: string
  required?: boolean
  onClose: () => void
  onConfirm: (text: string) => Promise<boolean>
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    const ok = await onConfirm(text.trim())
    setBusy(false)
    if (ok) {
      setText('')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="reason-form" disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id="reason-form" className="stack" onSubmit={submit}>
        <Field label={label}>
          <textarea value={text} required={required} onChange={(event) => setText(event.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
