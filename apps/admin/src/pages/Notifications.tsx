import { useState } from 'react'
import { Badge, Button, Card, DataTable, Field, PageHeader, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useCall } from '../lib/actions'
import { usePagedList } from '../lib/usePagedList'
import type { Notification } from '../types'

const AUDIENCES = [
  { value: 'ALL_BUYERS', label: 'All buyers' },
  { value: 'ALL_SELLERS', label: 'All sellers' },
  { value: 'LAGOS_CUSTOMERS', label: 'Customers in Lagos' },
  { value: 'UNVERIFIED_SELLERS', label: 'Unverified sellers' },
  { value: 'PAYOUT_RECIPIENTS', label: 'Payout recipients' },
]
const CHANNELS = [
  { value: 'PUSH', label: 'App push' },
  { value: 'SMS', label: 'SMS' },
  { value: 'EMAIL', label: 'Email' },
]

const historyColumns: Column<Notification>[] = [
  { key: 'title', header: 'Message', render: (item) => <span className="cell-title">{item.title}</span> },
  { key: 'audience', header: 'Audience', render: (item) => item.audience },
  { key: 'channel', header: 'Channel', render: (item) => CHANNELS.find((channel) => channel.value === item.channel)?.label ?? item.channel },
  { key: 'recipients', header: 'Delivered', align: 'right', render: (item) => `${item.delivered.toLocaleString('en-NG')} of ${item.recipients.toLocaleString('en-NG')}` },
  { key: 'failed', header: 'Failed', align: 'right', render: (item) => (item.failed ? <Badge tone="danger">{item.failed}</Badge> : <span className="muted">0</span>) },
  { key: 'status', header: 'Status', render: (item) => <StatusBadge status={item.status} /> },
  { key: 'when', header: 'Queued or scheduled', render: (item) => <span className="muted">{formatDateTime(item.sentAt)}</span> },
]

/** Writes a message to a group and sends it. Each recipient's result is recorded, including the reason for any failure. */
export function NotificationsPage() {
  const history = usePagedList<Notification>('/admin/notifications', [])
  const call = useCall(history.reload)
  const [audience, setAudience] = useState(AUDIENCES[0].value)
  const [channel, setChannel] = useState('PUSH')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')

  async function send(asDraft: boolean) {
    const ok = await call(
      () =>
        api.post('/admin/notifications', {
          title,
          body,
          audience,
          channel,
          draft: asDraft,
          ...(scheduledAt && !asDraft ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}),
        }),
      asDraft ? 'Draft saved' : scheduledAt ? 'Message scheduled' : 'Message queued',
    )
    if (ok) {
      setTitle('')
      setBody('')
      setScheduledAt('')
    }
  }

  return (
    <>
      <PageHeader title="Send notification" description="Reach buyers or sellers with a push, text or email. Each send records who was reached and who was not." />

      <div className="split">
        <Card title="Compose">
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              send(false)
            }}
          >
            <div>
              <Field label="Audience">
                <select value={audience} onChange={(event) => setAudience(event.target.value)}>
                  {AUDIENCES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div>
              <span className="field" style={{ fontWeight: 600 }}>
                Channel
                <span className="segmented" role="radiogroup" aria-label="Channel" style={{ alignSelf: 'flex-start' }}>
                  {CHANNELS.map((option) => (
                    <label key={option.value}>
                      <input type="radio" name="channel" value={option.value} checked={channel === option.value} onChange={() => setChannel(option.value)} />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </span>
              </span>
            </div>
            <div className="wide">
              <Field label="Title" hint="Shown on the lock screen. Keep it under 60 characters.">
                <input value={title} maxLength={60} required onChange={(event) => setTitle(event.target.value)} />
              </Field>
            </div>
            <div className="wide">
              <Field label="Message">
                <textarea value={body} maxLength={240} required onChange={(event) => setBody(event.target.value)} />
              </Field>
              <small className="muted">{body.length} of 240 characters</small>
            </div>
            <div>
              <Field label="Send later (optional)" hint="Leave empty to queue it now">
                <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} />
              </Field>
            </div>
            <div className="wide row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" onClick={() => send(true)}>
                Save draft
              </Button>
              <Button variant="primary" type="submit">
                {scheduledAt ? 'Schedule' : 'Send now'}
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Preview" description={channel === 'PUSH' ? 'As it looks on a phone.' : 'Shown as it would arrive.'}>
          <div className="phone-preview" aria-label="Notification preview">
            <div className="notif-bubble">
              <strong style={{ color: 'var(--ink)' }}>{title || 'Notification title'}</strong>
              <p style={{ marginTop: 4 }}>{body || 'Your message appears here.'}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card title="History" flush>
        <DataTable columns={historyColumns} rows={history.items ?? []} getRowKey={(item) => item.id} emptyTitle={history.loading ? 'Loading…' : 'Nothing sent yet'} />
        <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
          <span className="muted">
            Page {history.page} of {Math.max(1, Math.ceil(history.total / history.pageSize))}
          </span>
          <Button size="sm" disabled={history.page <= 1} onClick={() => history.setPage(history.page - 1)}>
            Previous
          </Button>
          <Button size="sm" disabled={history.page * history.pageSize >= history.total} onClick={() => history.setPage(history.page + 1)}>
            Next
          </Button>
        </div>
      </Card>
    </>
  )
}
