export type ZoneClassification = 'Normal' | 'Suspicious' | 'Critical';
export type IssueType = 'none' | 'leakage' | 'blockage';
export type WorkflowStatus =
  | 'Pending'
  | 'Reviewed'
  | 'Assigned'
  | 'Under Maintenance'
  | 'Awaiting Verification'
  | 'Resolved';

export interface Area {
  id: string;
  name: string;
  city: string;
  center_lat: number;
  center_lng: number;
  zoom_level: number;
  status: string;
  description: string | null;
}

export interface NetworkNode {
  id: string;
  area_id: string;
  code: string;
  name: string | null;
  lat: number;
  lng: number;
  node_type: 'source' | 'node' | 'junction';
  households: number;
}

export interface Junction {
  id: string;
  area_id: string;
  node_id: string;
  code: string;
  connected_pipeline_ids: string[];
}

export interface Pipeline {
  id: string;
  area_id: string;
  code: string;
  road_name: string | null;
  tier: number;
  diameter_m: number;
  length_m: number;
  material: string;
  age_years: number;
  start_node_id: string;
  end_node_id: string;
  coordinates: [number, number][];
  normal_flow_lpm: number;
  normal_pressure_bar: number;
  normal_vibration_hz: number;
}

export interface Sensor {
  id: string;
  area_id: string;
  pipeline_id: string;
  node_id: string | null;
  code: string;
  sensor_type: 'AQS' | 'FMI' | 'PT' | 'YF' | 'WQ';
  model: string;
  lat: number;
  lng: number;
  unit: string;
  min_range: number;
  max_range: number;
  is_active: boolean;
}

export interface ZoneStatus {
  pipeline_id: string;
  classification: ZoneClassification;
  issue_type: IssueType;
  incoming_flow_lpm: number;
  outgoing_flow_lpm: number;
  flow_difference_lpm: number;
  estimated_water_loss_l_30m: number;
  pressure_bar: number;
  vibration_hz: number;
  damage_location_m: number | null;
  damage_lat: number | null;
  damage_lng: number | null;
  is_estimated_location: boolean;
  latest_reading_id: string | null;
  evaluated_at: string;
  updated_at: string;
}

export interface SensorReading {
  id: string;
  pipeline_id: string;
  sensor_id: string;
  incoming_flow_lpm: number;
  outgoing_flow_lpm: number;
  flow_difference_lpm: number;
  pressure_bar: number;
  vibration_hz: number;
  source: 'simulation' | 'scheduled';
  recorded_at: string;
}

export interface Alert {
  id: string;
  pipeline_id: string;
  area_id: string;
  classification: 'Suspicious' | 'Critical';
  issue_type: string;
  title: string;
  description: string;
  start_node_code: string;
  end_node_code: string;
  damage_location_m: number | null;
  damage_lat: number | null;
  damage_lng: number | null;
  is_estimated_location: boolean;
  incoming_flow_lpm: number;
  outgoing_flow_lpm: number;
  flow_difference_lpm: number;
  estimated_water_loss_l_30m: number;
  pressure_bar: number;
  vibration_hz: number;
  workflow_status: WorkflowStatus;
  consecutive_normal_count: number;
  detected_at: string;
  latest_reading_at: string;
  resolved_at: string | null;
  updated_at: string;
}

export interface MaintenanceAssignment {
  id: string;
  alert_id: string;
  assigned_team: string | null;
  assigned_worker: string | null;
  notes: string | null;
  progress_percent: number;
  reported_complete_at: string | null;
  verified_at: string | null;
  verification_outcome: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  alert_id: string | null;
  pipeline_id: string | null;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  is_read: boolean;
  created_at: string;
}

export interface DetectionThresholds {
  flow_diff_suspicious_lpm: number;
  flow_diff_critical_lpm: number;
  pressure_drop_suspicious_bar: number;
  pressure_drop_critical_bar: number;
  pressure_spike_suspicious_bar: number;
  pressure_spike_critical_bar: number;
  vibration_suspicious_hz: number;
  vibration_critical_hz: number;
  evaluation_interval_minutes: number;
  required_consecutive_normal_readings: number;
}

export interface UserProfile {
  id: string;
  full_name: string | null;
  email: string | null;
  department: string | null;
  designation: string | null;
}
