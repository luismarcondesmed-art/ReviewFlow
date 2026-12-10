import { Link, NavLink, Outlet } from 'react-router';
import { useRepository } from './data/RepositoryProvider';
import { TABS } from './tabs';
import { Icon } from './ui/Icon';
import { useOnline } from './ui/useOnline';

function StorageStatus() {
  const { mode } = useRepository();
  const online = useOnline();
  if (mode === 'local') {
    return (
      <span className="rf-status" data-state="local" title="Sem Firebase configurado: os dados ficam só nesta aba e somem ao recarregar.">
        Modo local
      </span>
    );
  }
  return online
    ? <span className="rf-status" title="Tudo salvo e sincronizado"><Icon name="cloud" size={16} /><span className="rf-sr">Sincronizado</span></span>
    : <span className="rf-status" data-state="offline" title="Sem internet: suas alterações ficam no aparelho e sincronizam depois"><Icon name="cloudOff" size={16} /> Offline</span>;
}

const Wordmark = () => <Link to="/hoje" className="rf-wordmark">ReviewFlow<small>3.0</small></Link>;

export function Shell() {
  return (
    <div className="rf-shell">
      <header className="rf-topbar">
        <Wordmark />
        <span className="rf-spacer" />
        <StorageStatus />
        <NavLink to="/ajustes" className="rf-icon-btn" aria-label="Ajustes" viewTransition><Icon name="settings" /></NavLink>
      </header>

      <aside className="rf-sidebar">
        <Wordmark />
        <SectionNav />
        <span className="rf-spacer" />
        <StorageStatus />
        <NavLink to="/ajustes" className="rf-sidebar-link" viewTransition><Icon name="settings" /> Ajustes</NavLink>
      </aside>

      <main className="rf-main">
        <Outlet />
      </main>
      <MobileNav />
    </div>
  );
}

// One nav landmark: the sidebar copy on desktop, the bottom bar on phones (the other is display: none).
function SectionNav() {
  return (
    <nav className="rf-nav" aria-label="Seções">
      {TABS.map(tab => (
        <NavLink key={tab.path} to={`/${tab.path}`} viewTransition>
          <span className="rf-nav-pill"><Icon name={tab.icon} /></span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

function MobileNav() {
  return <div className="rf-mobile-nav"><SectionNav /></div>;
}
