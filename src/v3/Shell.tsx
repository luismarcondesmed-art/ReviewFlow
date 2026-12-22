import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { AccountMenu } from './AccountSection';
import { pace } from './data/plan';
import { TimerPill } from './FocusTimer';
import { useRepository } from './data/RepositoryProvider';
import { useCollection } from './data/useCollection';
import { useProfile } from './data/useProfile';
import { useToday } from './data/useToday';
import { OverlayProvider, useOverlays } from './overlays';
import { inTab, SIDEBAR, TABS } from './tabs';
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

/** Keeps the numbers used by the reminders up to date, once some device of the account has them on. */
function ReminderSync() {
  const { repo, mode, uid } = useRepository();
  const on = useProfile()?.profile.pushReminders ?? false;
  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    // The key is checked here so the module is not even loaded for who does not use reminders.
    const here = (() => { try { return localStorage.getItem('rf3-reminders')?.includes('"on":true'); } catch { return false; } })();
    if (on || here) void import('./data/reminderSync').then(m => { if (active) stop = m.startReminderSync({ mode, uid }, repo); }, () => undefined);
    return () => { active = false; stop?.(); };
  }, [repo, mode, uid, on]);
  return null;
}

function SearchButton() {
  const { openSearch } = useOverlays();
  return (
    <button type="button" className="rf-glass-circle rf-search-button" aria-label="Buscar" title="Buscar (Ctrl K)" onClick={openSearch}>
      <Icon name="search" />
    </button>
  );
}

function LogButton({ compact }: { compact?: boolean }) {
  const { openLog } = useOverlays();
  return compact ? (
    <button type="button" className="rf-tab-add" aria-label="Registrar estudo" onClick={() => openLog()}><Icon name="plus" size={24} /></button>
  ) : (
    <button type="button" className="rf-btn rf-btn-primary rf-log-button" onClick={() => openLog()}><Icon name="plus" size={18} /> Registrar estudo</button>
  );
}

/** The goal, always in view on wide screens: exam, days left and content seen. */
function GoalCard() {
  const today = useToday();
  const profile = useProfile()?.profile;
  const lessons = useCollection('lessons') ?? [];
  const p = pace(lessons, today, profile?.examDate);
  const share = p.total ? Math.round((p.seen / p.total) * 100) : 0;
  return (
    <NavLink to="/ajustes#objetivo" className="rf-goal-card" viewTransition>
      <small>Objetivo</small>
      <strong>{profile?.examName || (profile?.examDate ? 'Prova' : 'Defina seu objetivo')}</strong>
      <span>{p.daysLeft !== undefined ? (p.daysLeft > 0 ? `Prova em ${p.daysLeft} dias` : 'Prova hoje ou já passou') : 'Data da prova, metas do dia'}</span>
      {p.total > 0 && (
        <>
          <span className="rf-meter" aria-hidden="true"><span style={{ inlineSize: `${share}%` }} /></span>
          <span className="rf-num">{share}% do conteúdo visto</span>
        </>
      )}
    </NavLink>
  );
}

function Sidebar() {
  const onSubject = useLocation().pathname.startsWith('/materia/');
  const today = useToday();
  const due = useCollection('topics')?.filter(t => t.memory && t.memory.dueAt <= today).length ?? 0;
  return (
    <nav className="rf-sidebar" aria-label="Seções">
      <span className="rf-sidebar-brand"><span className="rf-brand-mark" aria-hidden="true"><Icon name="review" size={16} /></span>ReviewFlow</span>
      <GoalCard />
      <div className="rf-sidebar-links">
        {SIDEBAR.map(item => (
          <NavLink key={item.path} to={`/${item.path}`} end={item.end} className={({ isActive }) => (isActive || (item.path === 'progresso' && onSubject) ? 'active' : '')} viewTransition>
            <Icon name={item.icon} size={19} />
            <span>{item.label}</span>
            {item.path === 'revisar' && due > 0 && <span className="rf-badge rf-num">{due}</span>}
          </NavLink>
        ))}
      </div>
      <AccountMenu place="sidebar" />
      <NavLink to="/ajustes" className="rf-sidebar-foot" viewTransition><Icon name="settings" size={19} /><span>Ajustes</span></NavLink>
    </nav>
  );
}

function TabLink({ tab }: { tab: (typeof TABS)[number] }) {
  const { pathname } = useLocation();
  const active = inTab(tab, pathname);
  return (
    <Link to={`/${tab.path}`} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined} viewTransition>
      <Icon name={tab.icon} size={22} />
      <span>{tab.label}</span>
    </Link>
  );
}

/**
 * Chrome in the idiom of Apple's apps. Phones: a translucent navigation bar and a floating tab bar
 * with "Registrar estudo" in the middle. Wide screens: a sidebar with the goal, like iPadOS/macOS, and
 * the register button always at the top right.
 */
export function Shell() {
  const [compactTitle, setCompactTitle] = useState<string | null>(null);
  return (
    <NavTitleProvider value={setCompactTitle}>
      <OverlayProvider>
        <ReminderSync />
        {/* New screens open at the top; going back returns to where the list was. */}
        <ScrollRestoration />
        <div className="rf-shell">
          <a href="#conteudo" className="rf-skip">Pular para o conteúdo</a>
          <Sidebar />
          <div className="rf-content">
            <header className="rf-navbar" data-compact={compactTitle !== null}>
              <span className="rf-navbar-brand">ReviewFlow</span>
              <span className="rf-navbar-title" aria-hidden="true">{compactTitle}</span>
              <span className="rf-navbar-trailing">
                <TimerPill />
                <StorageStatus />
                <SearchButton />
                <span className="rf-wide-only"><LogButton /></span>
                <span className="rf-narrow-only"><AccountMenu place="navbar" /></span>
                <NavLink to="/ajustes" className="rf-glass-circle rf-narrow-only" aria-label="Ajustes" viewTransition><Icon name="settings" /></NavLink>
              </span>
            </header>

            <main className="rf-main" id="conteudo" tabIndex={-1}>
              <Outlet />
            </main>
          </div>

          <div className="rf-tabbar-dock">
            <nav className="rf-tabbar" aria-label="Seções">
              {TABS.slice(0, 2).map(tab => <TabLink key={tab.path} tab={tab} />)}
              <LogButton compact />
              {TABS.slice(2).map(tab => <TabLink key={tab.path} tab={tab} />)}
            </nav>
          </div>
        </div>
      </OverlayProvider>
    </NavTitleProvider>
  );
}
