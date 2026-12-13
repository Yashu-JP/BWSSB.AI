import React, { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Droplets,
  LayoutDashboard,
  AlertTriangle,
  Wrench,
  Settings,
  User,
  Bell,
  Loader2,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { useBwssdData } from './hooks/useBwssdData';
import { AuthPage } from './components/AuthPage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { AlertsView } from './components/AlertsView';
import { MaintenanceView } from './components/MaintenanceView';
import { SettingsView } from './components/SettingsView';
import { HardwareSimulationPortal } from './components/HardwareSimulationPortal';
import { ProfileView } from './components/ProfileView';

type NavTab = 'overview' | 'alerts' | 'maintenance' | 'settings' | 'simulation' | 'profile';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [guestEmail, setGuestEmail] = useState<string | null>(() =>
    localStorage.getItem('bwssd_guest_email')
  );
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [notifOpen, setNotifOpen] = useState(false);
  const [focusedAlertId, setFocusedAlertId] = useState<string | null>(null);
  const [focusedSimPipelineId, setFocusedSimPipelineId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const {
    loading,
    areas,
    nodes,
    pipelines,
    sensors,
    zoneStatuses,
    alerts,
    assignments,
    notifications,
    thresholds,
    profile,
    lastSyncAt,
    submitSimulationReading,
    updateAlertWorkflow,
    fetchPipelineReadings,
    verifyPipelineReading,
    markNotificationRead,
    markAllNotificationsRead,
    updateProfile,
  } = useBwssdData(session?.user?.id, Boolean(session || guestEmail));

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!session && !guestEmail) {
    return (
      <AuthPage
        onGuestLogin={(email) => {
          localStorage.setItem('bwssd_guest_email', email);
          setGuestEmail(email);
        }}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activeAlertCount = alerts.filter((a) => a.workflow_status !== 'Resolved').length;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'alerts', label: 'Alerts', icon: <AlertTriangle className="w-4 h-4" />, badge: activeAlertCount },
    { id: 'maintenance', label: 'Maintenance', icon: <Wrench className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-xl font-bold text-on-surface">
                BWSSD<span className="text-water-pipe">.ai</span>
              </span>
              <span className="hidden md:inline-block ml-2 text-xs text-outline">
                {activeTab === 'simulation' ? 'Hardware Simulation Portal' : 'User Portal'}
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-surface-container-low p-1 rounded-xl border border-outline-variant/70">
            {navItems.map((item) => {
              const isCurrent =
                activeTab === item.id || (item.id === 'settings' && activeTab === 'simulation');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    isCurrent
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge != null && item.badge > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-error text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl bg-surface-container-low border border-outline-variant hover:border-primary transition"
            >
              <Bell className="w-4 h-4 text-on-surface" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-lg p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-outline-variant/60">
                  <span className="text-xs font-bold text-on-surface">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-outline-variant/40 mt-1">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-outline py-6 text-center">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => {
                      const linkedAlert = n.alert_id
                        ? alerts.find((a) => a.id === n.alert_id)
                        : undefined;
                      const isResolvedNotif =
                        n.severity === 'success' || linkedAlert?.workflow_status === 'Resolved';
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            if (n.alert_id) setFocusedAlertId(n.alert_id);
                            setActiveTab('alerts');
                          }}
                          className={`w-full text-left py-2.5 px-2 rounded-lg hover:bg-surface-container-low transition ${
                            !n.is_read ? 'bg-surface-container-low/60' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                isResolvedNotif
                                  ? 'bg-status-normal-container text-on-status-normal-container'
                                  : n.severity === 'critical'
                                  ? 'bg-status-critical-container text-on-status-critical-container'
                                  : 'bg-status-warning-container text-on-status-warning-container'
                              }`}
                            >
                              {isResolvedNotif ? 'Resolved' : n.severity.toUpperCase()}
                            </span>
                            {!n.is_read && (
                              <span className="w-2 h-2 rounded-full bg-water-pipe shrink-0" />
                            )}
                          </div>
                          <div className="text-xs font-semibold text-on-surface mt-1">{n.title}</div>
                          <p className="text-[11px] text-outline mt-0.5">{n.message}</p>
                          <span className="text-[10px] text-outline">
                            {new Date(n.created_at).toLocaleTimeString()}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className="md:hidden flex items-center justify-around border-t border-outline-variant/60 py-1.5 px-2 bg-surface-container-lowest">
          {navItems.map((item) => {
            const isCurrent =
              activeTab === item.id || (item.id === 'settings' && activeTab === 'simulation');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex flex-col items-center gap-0.5 ${
                  isCurrent ? 'text-primary' : 'text-outline'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-outline">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
            <p className="text-sm">Loading Indiranagar pipeline network...</p>
          </div>
        ) : activeTab === 'overview' ? (
          <OverviewDashboard
            areas={areas}
            pipelines={pipelines}
            nodes={nodes}
            sensors={sensors}
            zoneStatuses={zoneStatuses}
            alerts={alerts}
            lastSyncAt={lastSyncAt}
            fetchPipelineReadings={fetchPipelineReadings}
            onNavigateToAlerts={() => setActiveTab('alerts')}
            onOpenSimulationForPipeline={(pid) => {
              setFocusedSimPipelineId(pid);
              setActiveTab('simulation');
            }}
          />
        ) : activeTab === 'alerts' ? (
          <AlertsView
            alerts={alerts}
            pipelines={pipelines}
            assignments={assignments}
            zoneStatuses={zoneStatuses}
            thresholds={thresholds}
            initialAlertId={focusedAlertId}
            onReviewAndAssign={(aid) => {
              setFocusedAlertId(aid);
              setActiveTab('maintenance');
            }}
          />
        ) : activeTab === 'maintenance' ? (
          <MaintenanceView
            alerts={alerts}
            assignments={assignments}
            thresholds={thresholds}
            initialAlertId={focusedAlertId}
            onUpdateWorkflow={updateAlertWorkflow}
            onVerifyReading={verifyPipelineReading}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            thresholds={thresholds}
            onOpenSimulation={() => setActiveTab('simulation')}
          />
        ) : activeTab === 'simulation' ? (
          <HardwareSimulationPortal
            areas={areas}
            pipelines={pipelines}
            nodes={nodes}
            sensors={sensors}
            zoneStatuses={zoneStatuses}
            initialPipelineId={focusedSimPipelineId}
            onBackToSettings={() => setActiveTab('settings')}
            onSubmitSimulation={submitSimulationReading}
          />
        ) : (
          <ProfileView
            profile={profile}
            email={session?.user?.email ?? guestEmail ?? undefined}
            isGuest={!session && Boolean(guestEmail)}
            onUpdateProfile={updateProfile}
            onSignOut={async () => {
              localStorage.removeItem('bwssd_guest_email');
              setGuestEmail(null);
              if (session) await supabase.auth.signOut();
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
