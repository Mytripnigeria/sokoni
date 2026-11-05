import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { LogOut, Menu } from 'lucide-react'
import { NAV_GROUPS } from '../lib/nav'
import { useSession } from '../lib/session'
import { Avatar, Button, IconButton } from './ui'

export default function AppShell() {
  const [navOpen, setNavOpen] = useState(false)
  const { admin, can, signOut } = useSession()
  const navigate = useNavigate()

  // Only show the screens this staff member's role can use.
  const groups = NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => can(item.permission)) })).filter(
    (group) => group.items.length > 0,
  )

  function signOutNow() {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`app${navOpen ? ' nav-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <NavLink to="/" className="brand" onClick={() => setNavOpen(false)}>
          <span className="brand-mark" aria-hidden="true">S</span>
          Sokoni admin
        </NavLink>

        <nav className="stack" style={{ gap: 18 }}>
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-label">{group.label}</span>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className="nav-link"
                  onClick={() => setNavOpen(false)}
                >
                  <item.icon size={17} aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <IconButton label="Open navigation" className="menu-btn" onClick={() => setNavOpen((open) => !open)}>
            <Menu size={18} />
          </IconButton>
          <div className="topbar-spacer" />
          <div className="row" style={{ gap: 10 }}>
            <Avatar name={admin?.name ?? 'Staff'} />
            <div>
              <div style={{ fontWeight: 700, color: 'var(--ink)', lineHeight: 1.2 }}>{admin?.name}</div>
              <div className="muted" style={{ fontSize: 12 }}>{admin?.roleName}</div>
            </div>
          </div>
          <Button icon={<LogOut size={15} />} size="sm" onClick={signOutNow}>
            Sign out
          </Button>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
