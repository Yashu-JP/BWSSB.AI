import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  Activity,
  MapPin,
  Clock,
  Layers,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { NetworkMap } from './NetworkMap';
import type {
  Alert,
  Area,
  NetworkNode,
  Pipeline,
  Sensor,
  SensorReading,
  ZoneStatus,
} from '../types/bwssd';

interface OverviewDashboardProps {
  areas: Area[];
  pipelines: Pipeline[];
  nodes: NetworkNode[];
  sensors: Sensor[];
  zoneStatuses: Record<string, ZoneStatus>;
  alerts: Alert[];
  lastSyncAt: string;
  fetchPipelineReadings: (pipelineId: string) => Promise<SensorReading[]>;
  onNavigateToAlerts: () => void;
  onOpenSimulationForPipeline: (pipelineId: string) => void;
}

const PIE_COLORS = {
  Normal: '#2E6B45',
  Suspicious: '#D98700',
  Critical: '#BA1A1A',
};

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  areas,
  pipelines,
  nodes,
  sensors,
  zoneStatuses,
  alerts,
  lastSyncAt,
  fetchPipelineReadings,
  onNavigateToAlerts,
  onOpenSimulationForPipeline,
}) => {
  const [viewLevel, setViewLevel] = useState<'city' | 'network'>('network');
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [showSensors, setShowSensors] = useState(true);
  const [recentReadings, setRecentReadings] = useState<SensorReading[]>([]);

  const nodeMap = useMemo(() => {
    const m: Record<string, NetworkNode> = {};
    nodes.forEach((n) => (m[n.id] = n));
    return m;
  }, [nodes]);

  const stats = useMemo(() => {
    let normal = 0;
    let suspicious = 0;
    let critical = 0;
    let totalWaterLoss30m = 0;

    pipelines.forEach((p) => {
      const zs = zoneStatuses[p.id];
      const cls = zs?.classification ?? 'Normal';
      if (cls === 'Normal') normal++;
      else if (cls === 'Suspicious') suspicious++;
      else critical++;
      totalWaterLoss30m += zs?.estimated_water_loss_l_30m ?? 0;
    });

    const activeAlerts = alerts.filter((a) => a.workflow_status !== 'Resolved').length;
    return {
      total: pipelines.length,
      normal,
      suspicious,
      critical,
      totalWaterLoss30m: Math.round(totalWaterLoss30m),
      activeAlerts,
    };
  }, [pipelines, zoneStatuses, alerts]);

  const pieData = useMemo(
    () => [
      { name: 'Normal', value: stats.normal },
      { name: 'Suspicious', value: stats.suspicious },
      { name: 'Critical', value: stats.critical },
    ],
    [stats]
  );

  const barData = useMemo(() => {
    const sorted = [...pipelines].sort((a, b) => {
      const la = zoneStatuses[a.id]?.estimated_water_loss_l_30m ?? 0;
      const lb = zoneStatuses[b.id]?.estimated_water_loss_l_30m ?? 0;
      return lb - la;
    });
    return sorted.slice(0, 6).map((p) => {
      const zs = zoneStatuses[p.id];
      return {
        name: p.code,
        Incoming: zs?.incoming_flow_lpm ?? p.normal_flow_lpm,
        Outgoing: zs?.outgoing_flow_lpm ?? p.normal_flow_lpm,
        LossRate: Math.max(0, zs?.flow_difference_lpm ?? 0),
      };
    });
  }, [pipelines, zoneStatuses]);

  const selectedPipeline = useMemo(
    () => pipelines.find((p) => p.id === selectedPipelineId) ?? null,
    [pipelines, selectedPipelineId]
  );

  const selectedStatus = selectedPipeline ? zoneStatuses[selectedPipeline.id] : undefined;
  const selectedSensor = useMemo(
    () => (selectedPipeline ? sensors.find((s) => s.pipeline_id === selectedPipeline.id) : undefined),
    [sensors, selectedPipeline]
  );

  useEffect(() => {
    if (!selectedPipelineId) {
      setRecentReadings([]);
      return;
    }
    fetchPipelineReadings(selectedPipelineId).then(setRecentReadings);
  }, [selectedPipelineId, selectedStatus?.latest_reading_id, fetchPipelineReadings]);

  const activeAlertList = useMemo(
    () => alerts.filter((a) => a.workflow_status !== 'Resolved').slice(0, 5),
    [alerts]
  );

  const isStale = (iso?: string) => {
    if (!iso) return false;
    return Date.now() - new Date(iso).getTime() > 35 * 60 * 1000;
  };

  return (
    <div className="space-y-6">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Total Pipelines</div>
          <div className="font-display text-3xl font-bold text-on-surface mt-1">{stats.total}</div>
          <div className="text-[11px] text-outline mt-1">Indiranagar DMA</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Normal Zones</div>
          <div className="font-display text-3xl font-bold text-status-normal mt-1">{stats.normal}</div>
          <div className="text-[11px] text-status-normal mt-1">Within baseline</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Suspicious Zones</div>
          <div className="font-display text-3xl font-bold text-status-warning mt-1">{stats.suspicious}</div>
          <div className="text-[11px] text-status-warning mt-1">Requires review</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Critical Zones</div>
          <div className="font-display text-3xl font-bold text-error mt-1">{stats.critical}</div>
          <div className="text-[11px] text-error mt-1">Immediate attention</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Est. Water Loss</div>
          <div className="font-display text-3xl font-bold text-water-pipe mt-1">
            {stats.totalWaterLoss30m.toLocaleString()} <span className="text-base font-medium">L</span>
          </div>
          <div className="text-[11px] text-outline mt-1">Per 30-min interval</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4">
          <div className="text-xs font-medium text-outline">Active Alerts</div>
          <div className="font-display text-3xl font-bold text-on-surface mt-1">{stats.activeAlerts}</div>
          <div className="text-[11px] text-outline mt-1">Unresolved issues</div>
        </div>
      </div>

      {/* Main Map + Pipeline Detail Panel */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-outline mb-0.5">
              <button
                type="button"
                onClick={() => setViewLevel('city')}
                className={`hover:text-primary font-medium ${viewLevel === 'city' ? 'text-primary underline' : ''}`}
              >
                Bengaluru Overview
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => setViewLevel('network')}
                className={`hover:text-primary font-medium ${viewLevel === 'network' ? 'text-primary underline' : ''}`}
              >
                Indiranagar Network
              </button>
            </div>
            <h2 className="font-display text-xl font-bold text-on-surface">
              {viewLevel === 'city'
                ? 'Bengaluru Distribution Zones'
                : 'Indiranagar Pipeline Network Map'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSensors((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                showSensors
                  ? 'bg-surface-container-low border-primary/40 text-on-surface'
                  : 'bg-surface-container-lowest border-outline-variant text-outline'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Sensors {showSensors ? 'Visible' : 'Hidden'}
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-xs text-on-surface-variant">
              <Clock className="w-3.5 h-3.5 text-water-pipe" />
              Synced {new Date(lastSyncAt).toLocaleTimeString()}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={selectedPipeline ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <NetworkMap
              viewLevel={viewLevel}
              areas={areas}
              pipelines={pipelines}
              nodes={nodes}
              sensors={sensors}
              zoneStatuses={zoneStatuses}
              selectedPipelineId={selectedPipelineId}
              onSelectArea={() => setViewLevel('network')}
              onSelectPipeline={(id) => setSelectedPipelineId(id)}
              showSensors={showSensors}
              heightClass="h-[480px]"
            />
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 rounded bg-water-pipe inline-block" /> Normal Flow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 rounded bg-status-warning inline-block" /> Suspicious
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 rounded bg-error inline-block" /> Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" /> Junction
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-status-normal bg-white inline-block" /> Independent Sensor
              </span>
            </div>
          </div>

          {selectedPipeline && selectedStatus && (
            <div className="lg:col-span-4 bg-surface-container-low rounded-xl border border-outline-variant p-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-on-surface">
                        {selectedPipeline.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          selectedStatus.classification === 'Normal'
                            ? 'bg-status-normal-container text-on-status-normal-container'
                            : selectedStatus.classification === 'Suspicious'
                            ? 'bg-status-warning-container text-on-status-warning-container'
                            : 'bg-status-critical-container text-on-status-critical-container'
                        }`}
                      >
                        {selectedStatus.classification}
                      </span>
                    </div>
                    <p className="text-xs text-outline mt-0.5">
                      {selectedPipeline.road_name || 'Indiranagar Segment'} • {selectedPipeline.length_m} m •{' '}
                      {selectedPipeline.material}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPipelineId(null)}
                    className="p-1 rounded-md hover:bg-surface-container text-outline"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline-variant/60">
                    <span className="text-outline block">Start → End Nodes</span>
                    <span className="font-mono font-semibold text-on-surface">
                      {nodeMap[selectedPipeline.start_node_id]?.code} →{' '}
                      {nodeMap[selectedPipeline.end_node_id]?.code}
                    </span>
                  </div>
                  <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline-variant/60">
                    <span className="text-outline block">Sensor</span>
                    <span className="font-mono font-semibold text-on-surface">
                      {selectedSensor?.code ?? 'N/A'} ({selectedSensor?.sensor_type})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-surface-container-lowest p-3 rounded-lg border border-outline-variant/60">
                    <div className="flex items-center gap-1.5 text-[11px] text-outline">
                      <Droplets className="w-3.5 h-3.5 text-water-pipe" />
                      Incoming / Outgoing
                    </div>
                    <div className="font-mono text-sm font-bold text-on-surface mt-1">
                      {selectedStatus.incoming_flow_lpm} / {selectedStatus.outgoing_flow_lpm}{' '}
                      <span className="text-[11px] font-normal text-outline">L/min</span>
                    </div>
                  </div>
                  <div className="bg-surface-container-lowest p-3 rounded-lg border border-outline-variant/60">
                    <div className="flex items-center gap-1.5 text-[11px] text-outline">
                      <AlertTriangle className="w-3.5 h-3.5 text-status-warning" />
                      Flow Diff / Loss
                    </div>
                    <div className="font-mono text-sm font-bold text-on-surface mt-1">
                      {selectedStatus.flow_difference_lpm} L/min
                      <span className="block text-[11px] font-normal text-outline">
                        {selectedStatus.estimated_water_loss_l_30m} L / 30m
                      </span>
                    </div>
                  </div>
                  <div className="bg-surface-container-lowest p-3 rounded-lg border border-outline-variant/60">
                    <div className="flex items-center gap-1.5 text-[11px] text-outline">
                      <Gauge className="w-3.5 h-3.5 text-primary" />
                      Pressure
                    </div>
                    <div className="font-mono text-sm font-bold text-on-surface mt-1">
                      {selectedStatus.pressure_bar.toFixed(2)} bar
                      <span className="block text-[11px] font-normal text-outline">
                        Base: {selectedPipeline.normal_pressure_bar} bar
                      </span>
                    </div>
                  </div>
                  <div className="bg-surface-container-lowest p-3 rounded-lg border border-outline-variant/60">
                    <div className="flex items-center gap-1.5 text-[11px] text-outline">
                      <Activity className="w-3.5 h-3.5 text-status-normal" />
                      Vibration
                    </div>
                    <div className="font-mono text-sm font-bold text-on-surface mt-1">
                      {selectedStatus.vibration_hz.toFixed(1)} Hz
                      <span className="block text-[11px] font-normal text-outline">
                        Base: {selectedPipeline.normal_vibration_hz} Hz
                      </span>
                    </div>
                  </div>
                </div>

                {selectedStatus.classification !== 'Normal' && (
                  <div className="p-3 rounded-lg bg-status-critical-container/60 border border-error/20 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-on-status-critical-container">
                      <MapPin className="w-3.5 h-3.5" />
                      {selectedStatus.is_estimated_location
                        ? 'Estimated Damage Location'
                        : 'Simulated Damage Point'}
                    </div>
                    <p className="text-on-status-critical-container">
                      {selectedStatus.damage_location_m ?? Math.round(selectedPipeline.length_m / 2)} m from{' '}
                      {nodeMap[selectedPipeline.start_node_id]?.code} ({selectedStatus.issue_type})
                    </p>
                  </div>
                )}

                <div className="text-[11px] text-outline flex items-center justify-between">
                  <span>Last evaluated: {new Date(selectedStatus.evaluated_at).toLocaleString()}</span>
                  {isStale(selectedStatus.evaluated_at) && (
                    <span className="px-1.5 py-0.5 rounded bg-status-warning-container text-on-status-warning-container font-semibold">
                      Stale (&gt;35m)
                    </span>
                  )}
                </div>

                {recentReadings.length > 0 && (
                  <div className="pt-2 border-t border-outline-variant/60">
                    <div className="text-[11px] font-semibold text-on-surface-variant mb-1.5">
                      Recent Telemetry ({recentReadings.length})
                    </div>
                    <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                      {recentReadings.slice(0, 4).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-[11px] font-mono bg-surface-container-lowest px-2 py-1 rounded border border-outline-variant/40"
                        >
                          <span>
                            {r.incoming_flow_lpm}/{r.outgoing_flow_lpm} L/m · {r.pressure_bar.toFixed(2)}b ·{' '}
                            {r.vibration_hz.toFixed(0)}Hz
                          </span>
                          <span className="text-outline">{r.source}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenSimulationForPipeline(selectedPipeline.id)}
                className="mt-4 w-full py-2 px-3 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-95 transition"
              >
                Simulate Scenario on {selectedPipeline.code}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Supporting Analytics + Issue Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-2xl border border-outline-variant p-5">
          <h3 className="font-display text-lg font-bold text-on-surface">Zone Status Distribution</h3>
          <p className="text-xs text-outline mb-3">Indiranagar DMA · {stats.total} segments</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {pieData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[entry.name as keyof typeof PIE_COLORS]}
                    />
                  ))}
                </Pie>
                <RechartsTooltip />
                <Legend verticalAlign="bottom" height={30} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant p-5">
          <h3 className="font-display text-lg font-bold text-on-surface">
            Flow &amp; Water-Loss Comparison (L/min)
          </h3>
          <p className="text-xs text-outline mb-3">Top 6 segments by flow difference</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E1DE" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A422D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5A422D' }} />
                <RechartsTooltip />
                <Legend verticalAlign="bottom" height={30} />
                <Bar dataKey="Incoming" fill="#2B7A9B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Outgoing" fill="#2E6B45" radius={[4, 4, 0, 0]} />
                <Bar dataKey="LossRate" fill="#BA1A1A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 bg-surface-container-lowest rounded-2xl border border-outline-variant p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">Recent Active Issues</h3>
              <p className="text-xs text-outline">Latest un-resolved alerts</p>
            </div>
            <button
              type="button"
              onClick={onNavigateToAlerts}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all
            </button>
          </div>

          {activeAlertList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-outline">
              <CheckCircle2 className="w-8 h-8 text-status-normal mb-2" />
              <p className="text-sm font-medium text-on-surface">All Zones Normal</p>
              <p className="text-xs mt-1">
                Simulate a leak or blockage in Settings → Hardware Simulation to test detection.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1 overflow-y-auto">
              {activeAlertList.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedPipelineId(a.pipeline_id)}
                  className="w-full text-left p-3 rounded-xl bg-surface-container-low border border-outline-variant/70 hover:border-primary/50 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        a.classification === 'Critical'
                          ? 'bg-status-critical-container text-on-status-critical-container'
                          : 'bg-status-warning-container text-on-status-warning-container'
                      }`}
                    >
                      {a.classification}
                    </span>
                    <span className="text-[11px] font-mono text-outline">{a.workflow_status}</span>
                  </div>
                  <div className="text-xs font-semibold text-on-surface mt-1.5 line-clamp-1">
                    {a.title}
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">
                    Est. Loss: {a.estimated_water_loss_l_30m} L/30m
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
