import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, Wrench, Filter } from 'lucide-react';
import type { Alert, Pipeline } from '../types/bwssd';

interface AlertsViewProps {
  alerts: Alert[];
  pipelines: Pipeline[];
  onReviewAndAssign: (alertId: string) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  pipelines,
  onReviewAndAssign,
}) => {
  const [statusFilter, setStatusFilter] = useState<'active' | 'resolved' | 'all'>('active');
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const pipeMap = useMemo(() => {
    const m: Record<string, Pipeline> = {};
    pipelines.forEach((p) => (m[p.id] = p));
    return m;
  }, [pipelines]);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter === 'active') return a.workflow_status !== 'Resolved';
      if (statusFilter === 'resolved') return a.workflow_status === 'Resolved';
      return true;
    });
  }, [alerts, statusFilter]);

  const selectedAlert = useMemo(
    () => alerts.find((a) => a.id === selectedAlertId) ?? filtered[0] ?? null,
    [alerts, selectedAlertId, filtered]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-on-surface">Pipeline Alerts</h2>
          <p className="text-sm text-outline">
            Automatically generated from flow, pressure, and vibration evaluations.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-surface-container-lowest p-1 rounded-xl border border-outline-variant">
          <Filter className="w-3.5 h-3.5 text-outline ml-2 mr-1" />
          {(['active', 'resolved', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                statusFilter === tab
                  ? 'bg-primary text-on-primary'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-status-normal mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-on-surface">No alerts in this view</h3>
          <p className="text-sm text-outline mt-1">
            All monitored Indiranagar pipeline segments are operating normally.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            {filtered.map((alert) => {
              const isSelected = selectedAlert?.id === alert.id;
              return (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => setSelectedAlertId(alert.id)}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    isSelected
                      ? 'bg-surface-container-lowest border-primary shadow-sm'
                      : 'bg-surface-container-lowest border-outline-variant hover:border-primary/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          alert.classification === 'Critical'
                            ? 'bg-status-critical-container text-on-status-critical-container'
                            : 'bg-status-warning-container text-on-status-warning-container'
                        }`}
                      >
                        {alert.classification}
                      </span>
                      <span className="font-mono text-xs font-semibold text-on-surface">
                        {pipeMap[alert.pipeline_id]?.code ?? alert.pipeline_id}
                      </span>
                      <span className="text-xs text-outline capitalize">• {alert.issue_type}</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-surface-container text-on-surface-variant text-xs font-medium">
                      {alert.workflow_status}
                    </span>
                  </div>

                  <h3 className="font-semibold text-sm text-on-surface mt-2">{alert.title}</h3>
                  <p className="text-xs text-outline mt-1">{alert.description}</p>

                  <div className="flex flex-wrap items-center gap-4 mt-3 text-[11px] text-outline">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {alert.start_node_code} → {alert.end_node_code} (
                      {alert.is_estimated_location ? 'Est. ' : ''}
                      {alert.damage_location_m ?? '—'} m)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(alert.detected_at).toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedAlert && (
            <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant p-5 h-fit sticky top-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] text-outline">
                    Alert ID: {selectedAlert.id.slice(0, 8)}
                  </span>
                  <h3 className="font-display text-xl font-bold text-on-surface mt-0.5">
                    {selectedAlert.title}
                  </h3>
                </div>
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 ${
                    selectedAlert.classification === 'Critical' ? 'text-error' : 'text-status-warning'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">Segment &amp; Nodes</span>
                  <span className="font-mono font-semibold text-on-surface">
                    {selectedAlert.start_node_code} → {selectedAlert.end_node_code}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">
                    {selectedAlert.is_estimated_location ? 'Estimated Location' : 'Simulated Point'}
                  </span>
                  <span className="font-mono font-semibold text-on-surface">
                    {selectedAlert.damage_location_m ?? '—'} m from {selectedAlert.start_node_code}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">Incoming / Outgoing Flow</span>
                  <span className="font-mono font-semibold text-on-surface">
                    {selectedAlert.incoming_flow_lpm} / {selectedAlert.outgoing_flow_lpm} L/min
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">Flow Diff &amp; Est. Loss</span>
                  <span className="font-mono font-semibold text-error">
                    {selectedAlert.flow_difference_lpm} L/min ({selectedAlert.estimated_water_loss_l_30m} L/30m)
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">Pressure</span>
                  <span className="font-mono font-semibold text-on-surface">
                    {selectedAlert.pressure_bar.toFixed(2)} bar
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <span className="text-outline block">Vibration</span>
                  <span className="font-mono font-semibold text-on-surface">
                    {selectedAlert.vibration_hz.toFixed(1)} Hz
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-surface-container-low text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-outline">Workflow Status:</span>
                  <span className="font-semibold text-on-surface">{selectedAlert.workflow_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">Latest Reading:</span>
                  <span className="font-mono text-on-surface">
                    {new Date(selectedAlert.latest_reading_at).toLocaleString()}
                  </span>
                </div>
              </div>

              {selectedAlert.workflow_status !== 'Resolved' && (
                <button
                  type="button"
                  onClick={() => onReviewAndAssign(selectedAlert.id)}
                  className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
                >
                  <Wrench className="w-4 h-4" />
                  Manage in Maintenance Workflow
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
