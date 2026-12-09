import { NavLink, Outlet } from 'react-router';
import { useRepository } from './data/RepositoryProvider';
import { TABS } from './tabs';

export function Shell() {
  const { mode } = useRepository();
  return (
    <div className="rf-shell">
      <header className="rf-header">
        <span className="rf-brand">ReviewFlow <small>3.0 prévia</small></span>
        {mode === 'local' && (
          <span className="rf-badge" title="Sem Firebase configurado: os dados ficam só nesta aba e somem ao recarregar.">
            Modo local
          </span>
        )}
        <NavLink to="/ajustes" className="rf-settings">Ajustes</NavLink>
      </header>
      <main className="rf-main">
        <Outlet />
      </main>
      <nav className="rf-tabs" aria-label="Seções">
        {TABS.map(tab => (
          <NavLink key={tab.path} to={`/${tab.path}`}>{tab.label}</NavLink>
        ))}
      </nav>
    </div>
  );
}
