import React, { useState } from 'react';
import { Cpu, Bell, Sliders, ArrowRight } from 'lucide-react';
import type { DetectionThresholds } from '../types/bwssd';

interface SettingsViewProps {
  thresholds: DetectionThresholds | null;
  onOpenSimulation: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  thresholds,
  onOpenSimulation,
}) => {
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-on-surface">Settings</h2>
        <p className="text-sm text-outline">
          Access the Hardware Simulation Portal, notification preferences, and detection parameters.
        </p>
      </div>

      {/* Entry to Hardware Simulation Portal */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-water-pipe/15 text-water-pipe flex items-center justify-center shrink-0">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-on-surface">
              Hardware Simulation Portal
            </h3>
            <p className="text-sm text-outline mt-0.5">
              Select Indiranagar pipelines on the shared map, inject leakage or blockage faults, and
              send simulated flow, pressure, and vibration telemetry to the shared backend.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSimulation}
          className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold inline-flex items-center gap-2 shrink-0 hover:opacity-95 transition"
        >
          <span>Open Simulation</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Browser Notifications */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-status-warning-container text-status-warning flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-on-surface">Browser Notifications</h3>
            <p className="text-xs text-outline mt-0.5">
              Receive desktop alerts when new Suspicious or Critical pipeline conditions are detected.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={requestNotifications}
          disabled={notifPerm === 'granted' || notifPerm === 'unsupported'}
          className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold disabled:opacity-60"
        >
          {notifPerm === 'granted'
            ? 'Notifications Enabled'
            : notifPerm === 'denied'
            ? 'Blocked in Browser'
            : notifPerm === 'unsupported'
            ? 'Not Supported'
            : 'Enable Browser Alerts'}
        </button>
      </div>

      {/* Shared Detection Thresholds */}
      {thresholds && (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-primary" />
            <h3 className="font-display text-lg font-bold text-on-surface">
              Shared Backend Detection Configuration
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Flow Diff (Suspicious / Critical)</span>
              <span className="font-mono font-semibold text-on-surface">
                {thresholds.flow_diff_suspicious_lpm} / {thresholds.flow_diff_critical_lpm} L/min
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Pressure Drop (Susp / Crit)</span>
              <span className="font-mono font-semibold text-on-surface">
                -{thresholds.pressure_drop_suspicious_bar} / -{thresholds.pressure_drop_critical_bar} bar
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Pressure Spike (Susp / Crit)</span>
              <span className="font-mono font-semibold text-on-surface">
                +{thresholds.pressure_spike_suspicious_bar} / +{thresholds.pressure_spike_critical_bar} bar
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Vibration (Suspicious / Critical)</span>
              <span className="font-mono font-semibold text-on-surface">
                {thresholds.vibration_suspicious_hz} / {thresholds.vibration_critical_hz} Hz
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Periodic Evaluation Cycle</span>
              <span className="font-mono font-semibold text-on-surface">
                Every {thresholds.evaluation_interval_minutes} minutes
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-container-low">
              <span className="text-outline block">Verification Safeguard</span>
              <span className="font-mono font-semibold text-on-surface">
                {thresholds.required_consecutive_normal_readings} consecutive normal readings
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
