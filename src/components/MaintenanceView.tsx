import React, { useEffect, useState } from 'react';
import {
  Wrench,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  Loader2,
} from 'lucide-react';
import type { Alert, DetectionThresholds, MaintenanceAssignment } from '../types/bwssd';

interface MaintenanceViewProps {
  alerts: Alert[];
  assignments: Record<string, MaintenanceAssignment>;
  thresholds: DetectionThresholds | null;
  initialAlertId?: string | null;
  onUpdateWorkflow: (params: {
    alertId: string;
    workflowStatus: Alert['workflow_status'];
    assignedTeam?: string;
    assignedWorker?: string;
    notes?: string;
    progressPercent?: number;
  }) => Promise<void>;
  onVerifyReading: (pipelineId: string) => Promise<unknown>;
}

const LIFECYCLE_STEPS: Alert['workflow_status'][] = [
  'Pending',
  'Reviewed',
  'Assigned',
  'Under Maintenance',
  'Awaiting Verification',
  'Resolved',
];

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  alerts,
  assignments,
  thresholds,
  initialAlertId,
  onUpdateWorkflow,
  onVerifyReading,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(initialAlertId ?? null);
  const [team, setTeam] = useState('');
  const [worker, setWorker] = useState('');
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const selectedAlert = alerts.find((a) => a.id === selectedId) ?? alerts[0] ?? null;
  const selectedAssignment = selectedAlert ? assignments[selectedAlert.id] : undefined;
  const requiredNormal = thresholds?.required_consecutive_normal_readings ?? 2;

  useEffect(() => {
    if (initialAlertId) setSelectedId(initialAlertId);
  }, [initialAlertId]);

  useEffect(() => {
    if (!selectedAlert) return;
    const ma = assignments[selectedAlert.id];
    setTeam(ma?.assigned_team ?? '');
    setWorker(ma?.assigned_worker ?? '');
    setNotes(ma?.notes ?? '');
    setProgress(ma?.progress_percent ?? 0);
  }, [selectedAlert?.id, assignments]);

  const handleTransition = async (nextStatus: Alert['workflow_status'], nextProgress?: number) => {
    if (!selectedAlert) return;
    setSaving(true);
    try {
      await onUpdateWorkflow({
        alertId: selectedAlert.id,
        workflowStatus: nextStatus,
        assignedTeam: team.trim() || undefined,
        assignedWorker: worker.trim() || undefined,
        notes: notes.trim() || undefined,
        progressPercent: nextProgress ?? progress,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-on-surface">
          Maintenance &amp; Repair Verification
        </h2>
        <p className="text-sm text-outline">
          Assign teams, track repair progress, and verify restoration through subsequent sensor readings.
        </p>
      </div>

      {alerts.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-12 text-center">
          <Wrench className="w-10 h-10 text-outline mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-on-surface">No maintenance records yet</h3>
          <p className="text-sm text-outline mt-1">
            When an alert is generated, it will appear here for assignment and repair verification.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            {alerts.map((a) => {
              const ma = assignments[a.id];
              const isSelected = selectedAlert?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    isSelected
                      ? 'bg-surface-container-lowest border-primary shadow-sm'
                      : 'bg-surface-container-lowest border-outline-variant hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        a.workflow_status === 'Resolved'
                          ? 'bg-status-normal-container text-on-status-normal-container'
                          : a.workflow_status === 'Awaiting Verification'
                          ? 'bg-status-warning-container text-on-status-warning-container'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {a.workflow_status}
                    </span>
                    <span className="text-[11px] font-mono text-outline">
                      {a.start_node_code} → {a.end_node_code}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-on-surface mt-2">{a.title}</div>
                  <div className="text-xs text-outline mt-1 flex items-center justify-between">
                    <span>
                      {ma?.assigned_team
                        ? `Team: ${ma.assigned_team}`
                        : 'Unassigned'}
                    </span>
                    <span>{ma?.progress_percent ?? 0}%</span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedAlert && (
            <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant p-6 space-y-5 h-fit">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-on-surface">
                    {selectedAlert.title}
                  </h3>
                  <p className="text-xs text-outline mt-0.5">{selectedAlert.description}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    selectedAlert.workflow_status === 'Resolved'
                      ? 'bg-status-normal-container text-on-status-normal-container'
                      : 'bg-status-warning-container text-on-status-warning-container'
                  }`}
                >
                  {selectedAlert.workflow_status}
                </span>
              </div>

              {/* Lifecycle Stepper */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {LIFECYCLE_STEPS.map((step, idx) => {
                  const currentIdx = LIFECYCLE_STEPS.indexOf(selectedAlert.workflow_status);
                  const done = idx <= currentIdx;
                  return (
                    <div
                      key={step}
                      className={`p-2 rounded-lg text-center border text-[11px] font-medium ${
                        done
                          ? 'bg-status-normal-container/60 border-status-normal/30 text-on-status-normal-container'
                          : 'bg-surface-container-low border-outline-variant text-outline'
                      }`}
                    >
                      {step}
                    </div>
                  );
                })}
              </div>

              {/* Verification Status Banner */}
              {selectedAlert.workflow_status === 'Awaiting Verification' && (
                <div className="p-4 rounded-xl bg-status-warning-container border border-status-warning/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-sm font-semibold text-on-status-warning-container">
                      <Clock className="w-4 h-4" />
                      Awaiting Sensor Verification ({selectedAlert.consecutive_normal_count} / {requiredNormal} normal readings)
                    </div>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={async () => {
                        setVerifying(true);
                        try {
                          await onVerifyReading(selectedAlert.pipeline_id);
                        } finally {
                          setVerifying(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-status-normal text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-60"
                    >
                      {verifying ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Run Sensor Verification Check
                    </button>
                  </div>
                  <p className="text-xs text-on-status-warning-container">
                    Repair has been reported complete. The issue resolves automatically once {requiredNormal}{' '}
                    consecutive normal sensor readings confirm normal flow, pressure, and vibration.
                  </p>
                  {selectedAssignment?.verification_outcome && (
                    <p className="text-xs font-mono font-semibold text-error pt-1">
                      Last check: {selectedAssignment.verification_outcome}
                    </p>
                  )}
                </div>
              )}

              {selectedAlert.workflow_status === 'Resolved' && (
                <div className="p-4 rounded-xl bg-status-normal-container border border-status-normal/30 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-status-normal shrink-0 mt-0.5" />
                  <div className="text-xs text-on-status-normal-container space-y-1">
                    <div className="font-semibold text-sm">Verified &amp; Automatically Resolved</div>
                    <div>{selectedAssignment?.verification_outcome}</div>
                    {selectedAlert.resolved_at && (
                      <div className="font-mono">
                        Resolved at: {new Date(selectedAlert.resolved_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Assignment & Progress Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Maintenance Team / Contractor
                  </label>
                  <input
                    type="text"
                    disabled={selectedAlert.workflow_status === 'Resolved'}
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                    placeholder="e.g., Indiranagar Gang B / Suez"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Assigned Engineer / Valveman
                  </label>
                  <input
                    type="text"
                    disabled={selectedAlert.workflow_status === 'Resolved'}
                    value={worker}
                    onChange={(e) => setWorker(e.target.value)}
                    placeholder="e.g., Ramesh Kumar (JE)"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-on-surface-variant mb-1">
                  <span>Repair Progress</span>
                  <span className="font-mono">{progress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  disabled={selectedAlert.workflow_status === 'Resolved'}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Inspection &amp; Repair Notes
                </label>
                <textarea
                  rows={2}
                  disabled={selectedAlert.workflow_status === 'Resolved'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Valve isolated, clamp/gasket replaced, awaiting pressure stabilization..."
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
                />
              </div>

              {selectedAlert.workflow_status !== 'Resolved' && (
                <div className="flex flex-wrap gap-2.5 pt-2 border-t border-outline-variant/60">
                  {selectedAlert.workflow_status === 'Pending' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleTransition('Reviewed', 10)}
                      className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold hover:bg-secondary/40 transition"
                    >
                      Mark Reviewed
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving || (!team.trim() && !worker.trim())}
                    onClick={() => handleTransition('Assigned', Math.max(progress, 25))}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Assign Team
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('Under Maintenance', Math.max(progress, 50))}
                    className="px-4 py-2 rounded-lg bg-water-pipe text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Start / Update Maintenance
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTransition('Awaiting Verification', 90)}
                    className="px-4 py-2 rounded-lg bg-status-normal text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                    Report Repair Complete (Start Verification)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
