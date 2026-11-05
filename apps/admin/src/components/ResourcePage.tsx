import { useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Card, DataTable, Field, IconButton, Modal, Notice, PageHeader, SearchInput, Tabs } from './ui'
import type { Column } from './ui'

export type Values = Record<string, string>
export type Option = string | { value: string; label: string }

export interface CreateField {
  name: string
  label: string
  kind?: 'text' | 'number' | 'textarea' | 'select' | 'checkbox'
  options?: Option[]
  hint?: string
  required?: boolean
  defaultValue?: string
}

export interface ResourceTab<T> {
  id: string
  label: string
  /** Client-side filter. Not needed when the screen reads its tabs from the server. */
  match?: (row: T) => boolean
}

interface ResourcePageProps<T> {
  title: string
  description?: string
  rows: T[] | undefined
  loading?: boolean
  error?: string | null
  columns: Column<T>[]
  getRowKey: (row: T) => string
  /** Text the search box matches against. Omit to hide search. */
  searchText?: (row: T) => string
  tabs?: ResourceTab<T>[]
  /** Stat cards or notes shown between the header and the table. */
  summary?: ReactNode
  actions?: ReactNode
  /** Adds a button and dialog for a new row. Return true when the save worked, so the dialog closes. */
  createLabel?: string
  createFields?: CreateField[]
  onCreate?: (values: Values) => Promise<boolean>
  /** Adds an edit button per row. `initialValues` fills the dialog from the row. */
  editFields?: CreateField[]
  initialValues?: (row: T) => Values
  onEdit?: (row: T, values: Values) => Promise<boolean>
  onDelete?: (row: T) => Promise<boolean>
  deleteQuestion?: (row: T) => string
  /** Extra buttons or controls at the end of each row. */
  rowActions?: (row: T) => ReactNode
  emptyText?: string
  /** For long lists read a page at a time from the server. The screen owns the page, tab and search state. */
  pager?: { total: number; page: number; pageSize: number; onPage: (page: number) => void }
  server?: { tab: string; onTab: (id: string) => void; query: string; onQuery: (text: string) => void }
  /** Adds an Export button that downloads the list as CSV. */
  onExport?: () => void
}

/** Reads the values of a form into strings, keyed by field name. Unticked checkboxes read as 'false'. */
function readValues(form: HTMLFormElement, fields: CreateField[]): Values {
  const data = new FormData(form)
  const values: Values = {}
  for (const field of fields) {
    values[field.name] = field.kind === 'checkbox' ? (data.get(field.name) === 'on' ? 'true' : 'false') : String(data.get(field.name) ?? '')
  }
  return values
}

function FieldInput({ field, defaultValue }: { field: CreateField; defaultValue?: string }) {
  if (field.kind === 'checkbox') {
    return (
      <label className="toggle">
        <input type="checkbox" name={field.name} defaultChecked={defaultValue === 'true' || field.defaultValue === 'true'} />
        <span className="toggle-track" aria-hidden="true" />
        <span>{field.label}</span>
      </label>
    )
  }
  const initial = defaultValue ?? field.defaultValue
  return (
    <Field label={field.label} hint={field.hint}>
      {field.kind === 'select' ? (
        <select name={field.name} defaultValue={initial} required={field.required}>
          {field.options?.map((option) => {
            const item = typeof option === 'string' ? { value: option, label: option } : option
            return (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            )
          })}
        </select>
      ) : field.kind === 'textarea' ? (
        <textarea name={field.name} defaultValue={initial} required={field.required} />
      ) : (
        <input
          name={field.name}
          type={field.kind === 'number' ? 'number' : 'text'}
          defaultValue={initial}
          required={field.required}
          min={field.kind === 'number' ? 0 : undefined}
        />
      )}
    </Field>
  )
}

function FieldForm({
  id,
  fields,
  values,
  onSubmit,
}: {
  id: string
  fields: CreateField[]
  values?: Values
  onSubmit: (values: Values, form: HTMLFormElement) => void
}) {
  return (
    <form
      id={id}
      className="form-grid"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        onSubmit(readValues(event.currentTarget, fields), event.currentTarget)
      }}
    >
      {fields.map((field) => (
        <div key={field.name} className={field.kind === 'textarea' || field.kind === 'checkbox' ? 'wide' : undefined}>
          <FieldInput field={field} defaultValue={values?.[field.name]} />
        </div>
      ))}
    </form>
  )
}

export function ResourcePage<T>({
  title,
  description,
  rows,
  loading,
  error,
  columns,
  getRowKey,
  searchText,
  tabs,
  summary,
  actions,
  createLabel,
  createFields,
  onCreate,
  editFields,
  initialValues,
  onEdit,
  onDelete,
  deleteQuestion,
  rowActions,
  emptyText,
  pager,
  server,
  onExport,
}: ResourcePageProps<T>) {
  const [localQuery, setLocalQuery] = useState('')
  const [localTab, setLocalTab] = useState(tabs?.[0]?.id ?? '')
  const query = server ? server.query : localQuery
  const setQuery = server ? server.onQuery : setLocalQuery
  const tabId = server ? server.tab : localTab
  const setTabId = server ? server.onTab : setLocalTab
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<T | null>(null)
  const [busy, setBusy] = useState(false)

  const activeTab = tabs?.find((tab) => tab.id === tabId)
  const needle = query.trim().toLowerCase()

  // With a server, the rows already match the tab and the search; the screen asked for exactly those.
  const filtered = useMemo(
    () =>
      server
        ? rows ?? []
        : (rows ?? []).filter(
            (row) =>
              (!activeTab || !activeTab.match || activeTab.match(row)) &&
              (!needle || !searchText || searchText(row).toLowerCase().includes(needle)),
          ),
    [server, rows, activeTab, needle, searchText],
  )

  const tabItems = tabs?.map((tab) => ({
    id: tab.id,
    label: tab.label,
    count: server || !tab.match ? undefined : (rows ?? []).filter(tab.match).length,
  }))
  const totalPages = pager ? Math.max(1, Math.ceil(pager.total / pager.pageSize)) : 1

  const hasRowActions = Boolean(onEdit || onDelete || rowActions)
  const tableColumns: Column<T>[] = hasRowActions
    ? [
        ...columns,
        {
          key: 'actions',
          header: '',
          align: 'right',
          render: (row) => (
            <span className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
              {rowActions?.(row)}
              {editFields && onEdit && (
                <IconButton label="Edit" onClick={() => setEditing(row)}>
                  <Pencil size={15} />
                </IconButton>
              )}
              {onDelete && (
                <IconButton
                  label="Delete"
                  onClick={async () => {
                    if (!window.confirm(deleteQuestion?.(row) ?? 'Delete this? This cannot be undone.')) return
                    setBusy(true)
                    await onDelete(row)
                    setBusy(false)
                  }}
                >
                  <Trash2 size={15} />
                </IconButton>
              )}
            </span>
          ),
        },
      ]
    : columns

  const createButton =
    createLabel && createFields && onCreate ? (
      <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
        {createLabel}
      </Button>
    ) : null

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {onExport && (
              <Button icon={<Download size={16} />} onClick={onExport}>
                Export CSV
              </Button>
            )}
            {actions || createButton}
          </>
        }
      />
      {error && <Notice>{error}</Notice>}
      {summary}
      <Card flush>
        {(tabItems || searchText) && (
          <>
            {tabItems && <Tabs items={tabItems} value={tabId} onChange={setTabId} />}
            {searchText && (
              <div className="toolbar">
                <SearchInput value={query} onChange={setQuery} placeholder={`Search ${title.toLowerCase()}`} />
                <span className="muted">
                  {loading
                    ? 'Loading…'
                    : pager
                      ? `${pager.total} ${pager.total === 1 ? 'result' : 'results'}`
                      : `${filtered.length} ${filtered.length === 1 ? 'result' : 'results'}`}
                </span>
              </div>
            )}
          </>
        )}
        <DataTable
          columns={tableColumns}
          rows={filtered}
          getRowKey={getRowKey}
          emptyTitle={loading ? 'Loading…' : 'Nothing here yet'}
          emptyText={loading ? undefined : emptyText ?? 'Try another filter or search term.'}
        />
        {pager && (
          <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
            <span className="muted">
              Page {pager.page} of {totalPages}
            </span>
            <IconButton label="Previous page" disabled={pager.page <= 1} onClick={() => pager.onPage(pager.page - 1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton label="Next page" disabled={pager.page >= totalPages} onClick={() => pager.onPage(pager.page + 1)}>
              <ChevronRight size={16} />
            </IconButton>
          </div>
        )}
      </Card>

      {createFields && onCreate && createLabel && (
        <Modal
          open={creating}
          title={createLabel}
          onClose={() => setCreating(false)}
          footer={
            <>
              <Button onClick={() => setCreating(false)}>Cancel</Button>
              <Button variant="primary" type="submit" form="create-form" disabled={busy}>
                Save
              </Button>
            </>
          }
        >
          <FieldForm
            id="create-form"
            fields={createFields}
            onSubmit={async (values, form) => {
              setBusy(true)
              const ok = await onCreate(values)
              setBusy(false)
              if (ok) {
                form.reset()
                setCreating(false)
              }
            }}
          />
        </Modal>
      )}

      {editFields && onEdit && (
        <Modal
          open={editing !== null}
          title={`Edit ${title.toLowerCase()}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Button onClick={() => setEditing(null)}>Cancel</Button>
              <Button variant="primary" type="submit" form="edit-form" disabled={busy}>
                Save changes
              </Button>
            </>
          }
        >
          {editing !== null && (
            <FieldForm
              key={getRowKey(editing)}
              id="edit-form"
              fields={editFields}
              values={initialValues?.(editing)}
              onSubmit={async (values) => {
                setBusy(true)
                const ok = await onEdit(editing, values)
                setBusy(false)
                if (ok) setEditing(null)
              }}
            />
          )}
        </Modal>
      )}
    </>
  )
}
