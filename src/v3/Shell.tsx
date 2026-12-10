import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useRepository } from './data/RepositoryProvider';
import { OverlayProvider, useOverlays } from './overlays';
import { TABS } from './tabs';
import { NavTitleProvider } from './ui/apple';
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
  return online ? null : (
    <span className="rf-status" data-state="offline" title="Sem internet: suas alterações ficam no aparelho e sincronizam depois">
      <Icon name="cloudOff" size={14} /> Offline
    </span>
  );
}

function SearchButton() {
  const { openSearch } = useOverlays();
  return (
    <button type="button" className="rf-glass-circle rf-search-button" aria-label="Buscar" title="Buscar (Ctrl K)" onClick={openSearch}>
      <Icon name="search" />
    </button>
  );
}

/**
 * iOS-style chrome: a translucent navigation bar whose small title appears once the page's large
 * title scrolls away, and a floating glass tab bar (bottom on phones, top centre on wide screens,
 * like iPadOS). There is no sidebar, so content gets the full width.
 */
export function Shell() {
  const [compactTitle, setCompactTitle] = useState<string | null>(null);
  return (
    <NavTitleProvider value={setCompactTitle}>
      <OverlayProvider>
        <div className="rf-shell">
          <header className="rf-navbar" data-compact={compactTitle !== null}>
            <span className="rf-navbar-brand">ReviewFlow</span>
            <span className="rf-navbar-title" aria-hidden="true">{compactTitle}</span>
            <span className="rf-navbar-trailing">
              <StorageStatus />
              <NavLink to="/ajustes" className="rf-glass-circle" aria-label="Ajustes" viewTransition><Icon name="settings" /></NavLink>
            </span>
          </header>

          <main className="rf-main">
            <Outlet />
          </main>

          <div className="rf-tabbar-dock">
            <nav className="rf-tabbar" aria-label="Seções">
              {TABS.map(tab => (
                <NavLink key={tab.path} to={`/${tab.path}`} viewTransition>
                  <Icon name={tab.icon} size={22} />
                  <span>{tab.label}</span>
                </NavLink>
              ))}
            </nav>
            <SearchButton />
          </div>
        </div>
      </OverlayProvider>
    </NavTitleProvider>
  );
}
