import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  Alert,
  AppNotification,
  Area,
  DetectionThresholds,
  Junction,
  MaintenanceAssignment,
  NetworkNode,
  Pipeline,
  Sensor,
  SensorReading,
  UserProfile,
  ZoneStatus,
} from '../types/bwssd';

export function useBwssdData(userId: string | undefined, isEnabled: boolean = Boolean(userId)) {
  const [loading, setLoading] = useState(true);
  const [areas, setAreas] = useState<Area[]>([]);
  const [nodes, setNodes] = useState<NetworkNode[]>([]);
  const [junctions, setJunctions] = useState<Junction[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [zoneStatuses, setZoneStatuses] = useState<Record<string, ZoneStatus>>({});
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [assignments, setAssignments] = useState<Record<string, MaintenanceAssignment>>({});
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [thresholds, setThresholds] = useState<DetectionThresholds | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string>(new Date().toISOString());

  const prevAlertIdsRef = useRef<Set<string>>(new Set());

  const triggerBrowserNotification = useCallback((alert: Alert) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(`BWSSD.ai — ${alert.classification} Alert`, {
        body: `${alert.title} (Loss: ${alert.estimated_water_loss_l_30m} L/30m)`,
      });
    }
  }, []);

  const fetchAll = useCallback(async () => {
    if (!isEnabled) return;
    setLoading(true);
    try {
      const [
        areasRes,
        nodesRes,
        juncRes,
        pipesRes,
        sensRes,
        statusRes,
        alertsRes,
        assignRes,
        notifRes,
        cfgRes,
        profRes,
      ] = await Promise.all([
        supabase.from('areas').select('*').order('name'),
        supabase.from('nodes').select('*').order('code'),
        supabase.from('junctions').select('*').order('code'),
        supabase.from('pipelines').select('*').order('code'),
        supabase.from('sensors').select('*').order('code'),
        supabase.from('zone_status').select('*'),
        supabase.from('alerts').select('*').order('detected_at', { ascending: false }),
        supabase.from('maintenance_assignments').select('*'),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('configuration').select('*').eq('key', 'detection_thresholds').single(),
        userId
          ? supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      if (areasRes.data) setAreas(areasRes.data);
      if (nodesRes.data) setNodes(nodesRes.data);
      if (juncRes.data) setJunctions(juncRes.data);
      if (pipesRes.data) setPipelines(pipesRes.data);
      if (sensRes.data) setSensors(sensRes.data);

      if (statusRes.data) {
        const map: Record<string, ZoneStatus> = {};
        statusRes.data.forEach((zs: ZoneStatus) => {
          map[zs.pipeline_id] = zs;
        });
        setZoneStatuses(map);
      }

      if (alertsRes.data) {
        setAlerts(alertsRes.data);
        prevAlertIdsRef.current = new Set(alertsRes.data.map((a: Alert) => a.id));
      }

      if (assignRes.data) {
        const aMap: Record<string, MaintenanceAssignment> = {};
        assignRes.data.forEach((ma: MaintenanceAssignment) => {
          aMap[ma.alert_id] = ma;
        });
        setAssignments(aMap);
      }

      if (notifRes.data) setNotifications(notifRes.data);
      if (cfgRes.data?.value) setThresholds(cfgRes.data.value as DetectionThresholds);
      if (profRes.data) setProfile(profRes.data);
      setLastSyncAt(new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, [userId, isEnabled]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Real-time synchronization across both portals
  useEffect(() => {
    if (!isEnabled) return;

    const channel = supabase
      .channel('bwssd-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zone_status' },
        (payload) => {
          if (payload.new && 'pipeline_id' in payload.new) {
            const zs = payload.new as ZoneStatus;
            setZoneStatuses((prev) => ({ ...prev, [zs.pipeline_id]: zs }));
            setLastSyncAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'alerts' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newAlert = payload.new as Alert;
            setAlerts((prev) => [newAlert, ...prev.filter((a) => a.id !== newAlert.id)]);
            if (!prevAlertIdsRef.current.has(newAlert.id)) {
              prevAlertIdsRef.current.add(newAlert.id);
              triggerBrowserNotification(newAlert);
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = payload.new as Alert;
            setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          }
          setLastSyncAt(new Date().toISOString());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'maintenance_assignments' },
        (payload) => {
          if (payload.new && 'alert_id' in payload.new) {
            const ma = payload.new as MaintenanceAssignment;
            setAssignments((prev) => ({ ...prev, [ma.alert_id]: ma }));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const n = payload.new as AppNotification;
            setNotifications((prev) => [n, ...prev].slice(0, 40));
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = payload.new as AppNotification;
            setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
          }
        }
      )
      .subscribe();

    // Strict 30-minute periodic evaluation cycle
    const evalInterval = setInterval(async () => {
      await supabase.rpc('run_scheduled_evaluation_cycle');
    }, 30 * 60 * 1000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(evalInterval);
    };
  }, [isEnabled, triggerBrowserNotification]);

  const submitSimulationReading = async (params: {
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
  }) => {
    // Save active scenario metadata
    await supabase
      .from('simulation_scenarios')
      .update({ is_active: false })
      .eq('pipeline_id', params.pipelineId);

    await supabase.from('simulation_scenarios').insert({
      pipeline_id: params.pipelineId,
      created_by: userId,
      damage_enabled: params.damageEnabled,
      damage_type: params.damageEnabled ? params.damageType : 'none',
      damage_location_m: params.damageEnabled ? params.damageLocationM : null,
      damage_lat: params.damageEnabled ? params.damageLat : null,
      damage_lng: params.damageEnabled ? params.damageLng : null,
      severity: params.severity,
      configured_incoming_flow: params.incomingFlow,
      configured_outgoing_flow: params.outgoingFlow,
      configured_pressure: params.pressureBar,
      configured_vibration: params.vibrationHz,
      is_active: true,
    });

    // Send reading to shared backend detection engine (Single Source of Truth)
    const { data, error } = await supabase.rpc('process_sensor_reading', {
      p_pipeline_id: params.pipelineId,
      p_sensor_id: params.sensorId,
      p_incoming_flow: params.incomingFlow,
      p_outgoing_flow: params.outgoingFlow,
      p_pressure_bar: params.pressureBar,
      p_vibration_hz: params.vibrationHz,
      p_source: 'simulation',
      p_damage_type_hint: params.damageEnabled ? params.damageType : 'none',
      p_damage_location_m: params.damageEnabled ? params.damageLocationM : null,
      p_damage_lat: params.damageEnabled ? params.damageLat : null,
      p_damage_lng: params.damageEnabled ? params.damageLng : null,
      p_is_estimated_location: !params.damageEnabled,
    });

    if (error) throw error;
    return data;
  };

  const updateAlertWorkflow = async (params: {
    alertId: string;
    workflowStatus: Alert['workflow_status'];
    assignedTeam?: string;
    assignedWorker?: string;
    notes?: string;
    progressPercent?: number;
  }) => {
    const now = new Date().toISOString();
    const { error: alertErr } = await supabase
      .from('alerts')
      .update({
        workflow_status: params.workflowStatus,
        updated_at: now,
      })
      .eq('id', params.alertId);
    if (alertErr) throw alertErr;

    const existing = assignments[params.alertId];
    const payload = {
      alert_id: params.alertId,
      assigned_team: params.assignedTeam ?? existing?.assigned_team ?? null,
      assigned_worker: params.assignedWorker ?? existing?.assigned_worker ?? null,
      notes: params.notes ?? existing?.notes ?? null,
      progress_percent:
        params.progressPercent ??
        (params.workflowStatus === 'Awaiting Verification' ? 90 : existing?.progress_percent ?? 0),
      reported_complete_at:
        params.workflowStatus === 'Awaiting Verification' ? now : existing?.reported_complete_at ?? null,
      created_by: userId,
      updated_at: now,
    };

    if (existing) {
      const { error: maErr } = await supabase
        .from('maintenance_assignments')
        .update(payload)
        .eq('id', existing.id);
      if (maErr) throw maErr;
    } else {
      const { error: maErr } = await supabase.from('maintenance_assignments').insert(payload);
      if (maErr) throw maErr;
    }
  };

  const fetchPipelineReadings = async (pipelineId: string): Promise<SensorReading[]> => {
    const { data } = await supabase
      .from('sensor_readings')
      .select('*')
      .eq('pipeline_id', pipelineId)
      .order('recorded_at', { ascending: false })
      .limit(10);
    return (data as SensorReading[]) ?? [];
  };

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
  };

  const verifyPipelineReading = async (pipelineId: string) => {
    const { data, error } = await supabase.rpc('verify_pipeline_reading', {
      p_pipeline_id: pipelineId,
    });
    if (error) throw error;
    return data;
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select()
      .single();
    if (error) throw error;
    if (data) setProfile(data);
  };

  return {
    loading,
    areas,
    nodes,
    junctions,
    pipelines,
    sensors,
    zoneStatuses,
    alerts,
    assignments,
    notifications,
    thresholds,
    profile,
    lastSyncAt,
    refresh: fetchAll,
    submitSimulationReading,
    updateAlertWorkflow,
    fetchPipelineReadings,
    verifyPipelineReading,
    markNotificationRead,
    markAllNotificationsRead,
    updateProfile,
  };
}
