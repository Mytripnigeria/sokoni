import { useState, type FormEvent } from 'react'
import { Check, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, DataTable, Field, Modal, Notice, PageHeader, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage, type CreateField } from '../components/ResourcePage'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useAction, useCall } from '../lib/actions'
import { useSession } from '../lib/session'
import { useApi } from '../lib/useApi'
import type { AuditEntry, Roles, Staff, StaffInvite } from '../types'
import { usePagedList } from '../lib/usePagedList'
import { downloadCsv, withQuery } from '../lib/api'

/** Shown once after an invite. The setup link is only visible here. */
function InviteDialog({ invite, onClose }: { invite: StaffInvite | null; onClose: () => void }) {
  const link = invite ? `${window.location.origin}/setup?token=${encodeURIComponent(invite.setupToken)}` : ''
  return (
    <Modal open={invite !== null} title="Send this to your new colleague" onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      {invite && (
        <div className="stack">
          <Notice tone="info">Share this link through a channel you trust. It works once, for 72 hours.</Notice>
          <div>
            <h3>Setup link</h3>
            <code className="mono" style={{ display: 'block', wordBreak: 'break-all', marginTop: 6 }}>{link}</code>
          </div>
          <div className="row">
            <Button onClick={() => navigator.clipboard?.writeText(link)}>Copy setup link</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

/** Staff accounts. Invite, change role, switch access on or off, and resend an invite that was not finished. */

export function StaffPage() {
  const staff = useApi<Staff[]>('/admin/staff')
  const roles = useApi<Roles>('/admin/roles')
  const act = useAction(staff.reload)
  const call = useCall(staff.reload)
  const [invite, setInvite] = useState<StaffInvite | null>(null)
  const roleOptions = (roles.data?.roles ?? []).map((role) => ({ value: role.key, label: role.name }))

  const createFields: CreateField[] = [
    { name: 'name', label: 'Full name', required: true },
    { name: 'email', label: 'Work email', required: true },
    { name: 'role', label: 'Role', kind: 'select', options: roleOptions, defaultValue: 'SUPPORT' },
  ]
  const editFields: CreateField[] = [
    { name: 'role', label: 'Role', kind: 'select', options: roleOptions },
    {
      name: 'status',
      label: 'Access',
      kind: 'select',
      options: [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'DISABLED', label: 'Disabled' },
      ],
    },
  ]

  const columns: Column<Staff>[] = [
    {
      key: 'name',
      header: 'Staff member',
      render: (member) => (
        <>
          <span className="cell-title">{member.name}</span>
          <span className="cell-sub">{member.email}</span>
        </>
      ),
    },
    { key: 'role', header: 'Role', render: (member) => <Badge tone="brand">{member.roleName}</Badge> },
    { key: 'status', header: 'Status', render: (member) => <StatusBadge status={member.status} /> },
    { key: 'active', header: 'Last active', render: (member) => <span className="muted">{formatDateTime(member.lastActiveAt)}</span> },
  ]

  return (
    <>
      <ResourcePage
        title="Staff"
        description="People who can sign in to this dashboard."
        rows={staff.data}
        loading={staff.loading}
        error={staff.error}
        columns={columns}
        getRowKey={(member) => member.id}
        searchText={(member) => `${member.name} ${member.email} ${member.role}`}
        tabs={[
          { id: 'all', label: 'All', match: () => true },
          { id: 'invited', label: 'Invited', match: (member) => member.status === 'INVITED' },
        ]}
        createLabel="Invite staff"
        createFields={createFields}
        onCreate={async (values) => {
          const result = await call(() => api.post<StaffInvite>('/admin/staff', values), 'Invite created')
          if (result) setInvite(result)
          return result !== undefined
        }}
        editFields={editFields}
        initialValues={(member) => ({ role: member.role, status: member.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE' })}
        onEdit={(member, values) =>
          act(() => api.patch(`/admin/staff/${member.id}`, { role: values.role, status: values.status }), 'Staff access saved')
        }
        rowActions={(member) =>
          member.status === 'INVITED' ? (
            <Button
              size="sm"
              onClick={async () => {
                const result = await call(() => api.post<StaffInvite>(`/admin/staff/${member.id}/invite`), 'New invite created')
                if (result) setInvite(result)
              }}
            >
              New invite
            </Button>
          ) : null
        }
      />
      <InviteDialog invite={invite} onClose={() => setInvite(null)} />
    </>
  )
}

/** What each role can do. Roles are set in code, so this list is read-only. */
/** Create or edit a role. Only the permissions the signed-in person holds can be ticked on. */
function RoleEditor({
  target,
  permissions,
  onClose,
  onSaved,
}: {
  target: Roles['roles'][number] | 'new' | null
  permissions: { key: string; label: string }[]
  onClose: () => void
  onSaved: () => void
}) {
  const { can } = useSession()
  const role = target === 'new' ? null : target
  return (
    <Modal
      open={target !== null}
      title={role ? `Edit ${role.name}` : 'New role'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="role-form">
            Save role
          </Button>
        </>
      }
    >
      {target !== null && (
        <RoleForm key={role?.key ?? 'new'} role={role} permissions={permissions} canGrant={can} onClose={onClose} onSaved={onSaved} />
      )}
    </Modal>
  )
}

function RoleForm({
  role,
  permissions,
  canGrant,
  onClose,
  onSaved,
}: {
  role: Roles['roles'][number] | null
  permissions: { key: string; label: string }[]
  canGrant: (permission: string) => boolean
  onClose: () => void
  onSaved: () => void
}) {
  const save = useAction(onSaved)
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? [])

  const toggle = (key: string) => setSelected((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = { name, description, permissions: selected }
    const ok = role
      ? await save(() => api.patch(`/admin/roles/${role.key}`, body), 'Role saved')
      : await save(() => api.post('/admin/roles', body), 'Role created')
    if (ok) onClose()
  }

  return (
    <form id="role-form" className="stack" onSubmit={submit}>
      <Field label="Name">
        <input value={name} required minLength={2} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="What this role is for">
        <input value={description} onChange={(event) => setDescription(event.target.value)} />
      </Field>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>Permissions</legend>
        {permissions.map((permission) => {
          const checked = selected.includes(permission.key)
          return (
            <label className="toggle" key={permission.key}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!canGrant(permission.key) && !checked}
                onChange={() => toggle(permission.key)}
              />
              <span className="toggle-track" aria-hidden="true" />
              <span>{permission.label}</span>
            </label>
          )
        })}
      </fieldset>
      <p className="muted">You can only give out permissions you hold yourself. Greyed-out ones are not yours to give.</p>
    </form>
  )
}

/** Roles and what each can do. Owners of staff can edit them, and the super admin role stays fixed. */
export function RolesPage() {
  const { data, error, loading, reload } = useApi<Roles>('/admin/roles')
  const act = useAction(reload)
  const { can } = useSession()
  const [target, setTarget] = useState<Roles['roles'][number] | 'new' | null>(null)
  const roles = data?.roles ?? []
  const permissions = data?.permissions ?? []
  const columns: Column<{ key: string; label: string }>[] = [
    { key: 'permission', header: 'Permission', render: (permission) => permission.label },
    ...roles.map<Column<{ key: string; label: string }>>((role) => ({
      key: role.key,
      header: role.name,
      align: 'right',
      render: (permission) =>
        role.permissions.includes(permission.key) ? (
          <Check size={16} className="perm-yes" aria-label="Allowed" />
        ) : (
          <Minus size={16} className="perm-no" aria-label="Not allowed" />
        ),
    })),
  ]

  return (
    <>
      <PageHeader
        title="Roles"
        description="What each kind of staff member can see and do. The super admin role always has everything."
        actions={
          can('staff.manage') ? (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setTarget('new')}>
              New role
            </Button>
          ) : null
        }
      />
      {error && <Notice>{error}</Notice>}
      {loading && !data && <p className="muted">Loading…</p>}
      <div className="package-grid">
        {roles.map((role) => (
          <article className="package" key={role.key}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2>{role.name}</h2>
              <Badge>
                {role.memberCount} member{role.memberCount === 1 ? '' : 's'}
              </Badge>
            </div>
            <p className="muted">{role.description || 'No description'}</p>
            <span className="muted" style={{ fontSize: 12 }}>
              {role.permissions.length} of {permissions.length} permissions
              {role.key === 'SUPER_ADMIN' ? ' · fixed' : ''}
            </span>
            {can('staff.manage') && role.key !== 'SUPER_ADMIN' && (
              <div className="row">
                <Button size="sm" icon={<Pencil size={14} />} onClick={() => setTarget(role)}>
                  Edit
                </Button>
                {!role.system && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={<Trash2 size={14} />}
                    disabled={role.memberCount > 0}
                    title={role.memberCount > 0 ? 'Move its staff to another role first' : undefined}
                    onClick={() => {
                      if (window.confirm(`Delete the ${role.name} role?`)) act(() => api.del(`/admin/roles/${role.key}`), 'Role deleted')
                    }}
                  >
                    Delete
                  </Button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      <Card title="Permission matrix" flush>
        <DataTable columns={columns} rows={permissions} getRowKey={(permission) => permission.key} />
      </Card>
      <RoleEditor target={target} permissions={permissions} onClose={() => setTarget(null)} onSaved={reload} />
    </>
  )
}

/** Every change staff make. Kept for compliance, and it cannot be edited. */
export function AuditPage() {
  const list = usePagedList<AuditEntry>('/admin/audit', [])
  const columns: Column<AuditEntry>[] = [
    { key: 'when', header: 'When', render: (entry) => <span className="muted">{formatDateTime(entry.createdAt)}</span> },
    { key: 'actor', header: 'Staff member', render: (entry) => entry.actor },
    { key: 'action', header: 'Action', render: (entry) => entry.action },
    { key: 'target', header: 'Target', render: (entry) => <span className="mono">{entry.target}</span> },
  ]
  return (
    <ResourcePage
      title="Audit log"
      description="Every change staff make in this dashboard. Kept for compliance. It cannot be edited."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(entry) => entry.id}
      searchText={(entry) => entry.action}
      server={{ tab: '', onTab: () => undefined, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/audit', list.filters), 'audit-log.csv')}
    />
  )
}

