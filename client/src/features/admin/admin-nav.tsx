import { NavLink } from 'react-router-dom'

const links = [
  { to: '/admin/catalog', label: 'Catalog' },
  { to: '/admin/proposals', label: 'Proposals' },
  { to: '/admin/suppliers', label: 'Suppliers' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/audit', label: 'Audit logs' },
]

export function AdminNav() {
  return (
    <nav className="mt-5 flex flex-wrap gap-2" aria-label="Administration sections">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground'
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}
