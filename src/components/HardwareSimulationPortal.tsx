import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Play,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { NetworkMap } from './NetworkMap';
import type { Area, NetworkNode, Pipeline, Sensor, ZoneStatus } from '../types/bwssd';

interface HardwareSimulationPortalProps {
  areas: Area[];
  pipelines: Pipeline[];
  nodes: NetworkNode[];
  sensors: Sensor[];
  zoneStatuses: Record<string, ZoneStatus>;
  initialPipelineId?: string | null;
  onBackToSettings: () => void;
  onSubmitSimulation: (params: {
    pipelineId: string;
    sensorId: string;
    damageEnabled: boolean;
    damageType: 'none' | 'leakage' | 'blockage';
    damageLocationM: number | null;
    damageLat: number | null;
    damageLng: number | null;
    severity: 'low' | 'medium' | 'high';
    incomingFlow: number;
    outgoingFlow: number;
    pressureBar: number;
    vibrationHz: number;
  }) => Promise<unknown>;
}

function interpolateAlongPolyline(
  coords: [number, number][],
  distanceM: number,
  totalLengthM: number
): [number, number] {
  if (!coords.length) return [12.9768, 77.6408];
  if (coords.length === 1) return coords[0];
  const ratio = Math.max(0, Math.min(1, distanceM / (totalLengthM || 1)));
  const idxFloat = ratio * (coords.length - 1);
  const idx = Math.floor(idxFloat);
  const frac = idxFloat - idx;
  const a = coords[idx];
  const b = coords[Math.min(coords.length - 1, idx + 1)];
  return [
    Number((a[0] + (b[0] - a[0]) * frac).toFixed(6)),
    Number((a[1] + (b[1] - a[1]) * frac).toFixed(6)),
  ];
}

export const HardwareSimulationPortal: React.FC<HardwareSimulationPortalProps> = ({
  areas,
  pipelines,
  nodes,
  sensors,
  zoneStatuses,
  initialPipelineId,
  onBackToSettings,
  onSubmitSimulation,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    initialPipelineId || pipelines[0]?.id || 'pipe-001'
  );
  const [damageEnabled, setDamageEnabled] = useState<boolean>(true);
  const [damageType, setDamageType] = useState<'leakage' | 'blockage'>('leakage');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('high');
  const [damageLocationM, setDamageLocationM] = useState<number>(120);
  const [incomingFlow, setIncomingFlow] = useState<number>(280);
  const [outgoingFlow, setOutgoingFlow] = useState<number>(240);
  const [pressureBar, setPressureBar] = useState<number>(1.65);
  const [vibrationHz, setVibrationHz] = useState<number>(52);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (initialPipelineId) setSelectedId(initialPipelineId);
  }, [initialPipelineId]);

  const selectedPipeline = useMemo(
    () => pipelines.find((p) => p.id === selectedId) ?? pipelines[0],
    [pipelines, selectedId]
  );

  const selectedSensor = useMemo(
    () => sensors.find((s) => s.pipeline_id === selectedPipeline?.id),
    [sensors, selectedPipeline]
  );

  const currentZoneStatus = selectedPipeline ? zoneStatuses[selectedPipeline.id] : undefined;

  // Apply realistic hydraulic presets whenever pipeline, damage toggle, type, or severity changes
  const applyPreset = (
    pipe: Pipeline | undefined,
    enabled: boolean,
    type: 'leakage' | 'blockage',
    sev: 'low' | 'medium' | 'high'
  ) => {
    if (!pipe) return;
    if (!enabled) {
      setIncomingFlow(pipe.normal_flow_lpm);
      setOutgoingFlow(pipe.normal_flow_lpm);
      setPressureBar(pipe.normal_pressure_bar);
      setVibrationHz(pipe.normal_vibration_hz);
      return;
    }

    const sevFactor = sev === 'low' ? 0.12 : sev === 'medium' ? 0.24 : 0.42;
    if (type === 'leakage') {
      const loss = Math.round(pipe.normal_flow_lpm * sevFactor);
      setIncomingFlow(pipe.normal_flow_lpm);
      setOutgoingFlow(Math.max(5, pipe.normal_flow_lpm - loss));
      setPressureBar(
        Number(Math.max(0.4, pipe.normal_pressure_bar - (sev === 'low' ? 0.4 : sev === 'medium' ? 0.65 : 1.05)).toFixed(2))
      );
      setVibrationHz(sev === 'low' ? 30 : sev === 'medium' ? 40 : 56);
    } else {
      // Blockage: reduced outgoing flow + upstream pressure spike + vibration surge
      const drop = Math.round(pipe.normal_flow_lpm * sevFactor);
      setIncomingFlow(pipe.normal_flow_lpm);
      setOutgoingFlow(Math.max(5, pipe.normal_flow_lpm - drop));
      setPressureBar(
        Number((pipe.normal_pressure_bar + (sev === 'low' ? 0.5 : sev === 'medium' ? 0.75 : 1.15)).toFixed(2))
      );
      setVibrationHz(sev === 'low' ? 29 : sev === 'medium' ? 38 : 49);
    }
  };

  useEffect(() => {
    if (!selectedPipeline) return;
    setDamageLocationM(Math.round(selectedPipeline.length_m * 0.4));
    applyPreset(selectedPipeline, damageEnabled, damageType, severity);
  }, [selectedPipeline?.id]);

  const handleToggleDamage = (enabled: boolean) => {
    setDamageEnabled(enabled);
    applyPreset(selectedPipeline, enabled, damageType, severity);
  };

  const handleTypeChange = (type: 'leakage' | 'blockage') => {
    setDamageType(type);
    applyPreset(selectedPipeline, damageEnabled, type, severity);
  };

  const handleSeverityChange = (sev: 'low' | 'medium' | 'high') => {
    setSeverity(sev);
    applyPreset(selectedPipeline, damageEnabled, damageType, sev);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPipeline || !selectedSensor) return;
    setSubmitting(true);
    setResultMsg(null);
    try {
      const [dmgLat, dmgLng] = interpolateAlongPolyline(
        selectedPipeline.coordinates,
        damageLocationM,
        selectedPipeline.length_m
      );
      const res = (await onSubmitSimulation({
        pipelineId: selectedPipeline.id,
        sensorId: selectedSensor.id,
        damageEnabled,
        damageType: damageEnabled ? damageType : 'none',
        damageLocationM: damageEnabled ? damageLocationM : null,
        damageLat: damageEnabled ? dmgLat : null,
        damageLng: damageEnabled ? dmgLng : null,
        severity,
        incomingFlow,
        outgoingFlow,
        pressureBar,
        vibrationHz,
      })) as { classification?: string; flow_difference_lpm?: number; estimated_water_loss_l_30m?: number } | null;

      setResultMsg({
        ok: true,
        text: `Processed by shared backend → Official Zone Status: ${res?.classification ?? 'Updated'} (Flow diff: ${res?.flow_difference_lpm ?? 0} L/min, Loss: ${res?.estimated_water_loss_l_30m ?? 0} L/30m).`,
      });
    } catch (err: unknown) {
      setResultMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to submit simulation reading',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreNormal = async () => {
    if (!selectedPipeline || !selectedSensor) return;
    setDamageEnabled(false);
    setIncomingFlow(selectedPipeline.normal_flow_lpm);
    setOutgoingFlow(selectedPipeline.normal_flow_lpm);
    setPressureBar(selectedPipeline.normal_pressure_bar);
    setVibrationHz(selectedPipeline.normal_vibration_hz);
    setSubmitting(true);
    setResultMsg(null);
    try {
      const res = (await onSubmitSimulation({
        pipelineId: selectedPipeline.id,
        sensorId: selectedSensor.id,
        damageEnabled: false,
        damageType: 'none',
        damageLocationM: null,
        damageLat: null,
        damageLng: null,
        severity: 'low',
        incomingFlow: selectedPipeline.normal_flow_lpm,
        outgoingFlow: selectedPipeline.normal_flow_lpm,
        pressureBar: selectedPipeline.normal_pressure_bar,
        vibrationHz: selectedPipeline.normal_vibration_hz,
      })) as { classification?: string } | null;

      setResultMsg({
        ok: true,
        text: `Normal baseline reading submitted → Backend Status: ${res?.classification ?? 'Normal'}.`,
      });
    } catch (err: unknown) {
      setResultMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to restore baseline',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToSettings}
            className="p-2 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-water-pipe" />
              <h2 className="font-display text-2xl font-bold text-on-surface">
                Hardware Simulation Portal
              </h2>
            </div>
            <p className="text-sm text-outline">
              Configure leakage or blockage scenarios on the shared Indiranagar network and observe live backend detection.
            </p>
          </div>
        </div>

        {currentZoneStatus && (
          <div className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-xs flex items-center gap-2">
            <span className="text-outline">Shared Backend Status ({selectedPipeline?.code}):</span>
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                currentZoneStatus.classification === 'Normal'
                  ? 'bg-status-normal-container text-on-status-normal-container'
                  : currentZoneStatus.classification === 'Suspicious'
                  ? 'bg-status-warning-container text-on-status-warning-container'
                  : 'bg-status-critical-container text-on-status-critical-container'
              }`}
            >
              {currentZoneStatus.classification}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant p-4">
          <div className="text-xs font-semibold text-on-surface-variant mb-2">
            Click any pipeline segment on the shared Indiranagar map to configure simulation:
          </div>
          <NetworkMap
            viewLevel="network"
            areas={areas}
            pipelines={pipelines}
            nodes={nodes}
            sensors={sensors}
            zoneStatuses={zoneStatuses}
            selectedPipelineId={selectedPipeline?.id ?? null}
            onSelectArea={() => {}}
            onSelectPipeline={(id) => setSelectedId(id)}
            showSensors={true}
            heightClass="h-[520px]"
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant p-5 space-y-4 h-fit"
        >
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Target Pipeline Segment
            </label>
            <select
              value={selectedPipeline?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono"
            >
              {pipelines.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.road_name || 'Segment'} ({p.length_m}m)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant/70">
            <div>
              <div className="text-xs font-semibold text-on-surface">Damage Injection</div>
              <div className="text-[11px] text-outline">
                Enable fault or send normal operating readings
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggleDamage(!damageEnabled)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                damageEnabled
                  ? 'bg-error text-white'
                  : 'bg-status-normal text-white'
              }`}
            >
              {damageEnabled ? 'Damage Enabled' : 'Normal Mode'}
            </button>
          </div>

          {damageEnabled && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Damage Type
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['leakage', 'blockage'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleTypeChange(t)}
                        className={`py-2 rounded-lg text-xs font-semibold capitalize border transition ${
                          damageType === t
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-on-surface border-outline-variant'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Damage Severity
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleSeverityChange(s)}
                        className={`py-2 rounded-lg text-xs font-semibold capitalize border transition ${
                          severity === s
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-on-surface border-outline-variant'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-on-surface-variant mb-1">
                  <span>Damage Location along Segment</span>
                  <span className="font-mono">
                    {damageLocationM} m / {selectedPipeline?.length_m ?? 500} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={selectedPipeline?.length_m ?? 500}
                  step={5}
                  value={damageLocationM}
                  onChange={(e) => setDamageLocationM(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Incoming Flow (L/min)
              </label>
              <input
                type="number"
                step="1"
                value={incomingFlow}
                onChange={(e) => setIncomingFlow(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Outgoing Flow (L/min)
              </label>
              <input
                type="number"
                step="1"
                value={outgoingFlow}
                onChange={(e) => setOutgoingFlow(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Pressure (bar)
              </label>
              <input
                type="number"
                step="0.05"
                value={pressureBar}
                onChange={(e) => setPressureBar(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Vibration (Hz)
              </label>
              <input
                type="number"
                step="1"
                value={vibrationHz}
                onChange={(e) => setVibrationHz(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low text-xs flex justify-between font-mono">
            <span className="text-outline">Preview Flow Diff:</span>
            <span className="font-bold text-on-surface">
              {(incomingFlow - outgoingFlow).toFixed(1)} L/min (
              {Math.max(0, (incomingFlow - outgoingFlow) * 30).toFixed(0)} L / 30m)
            </span>
          </div>

          {resultMsg && (
            <div
              className={`p-3 rounded-lg text-xs flex items-start gap-2 border ${
                resultMsg.ok
                  ? 'bg-status-normal-container text-on-status-normal-container border-status-normal/30'
                  : 'bg-status-critical-container text-on-status-critical-container border-error/30'
              }`}
            >
              {resultMsg.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{resultMsg.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Apply &amp; Send Readings
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleRestoreNormal}
              className="py-2.5 px-3.5 rounded-lg bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary/50 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Send Normal Reading
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
