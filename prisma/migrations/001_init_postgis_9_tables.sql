-- =============================================================================
-- Migration 001: PostGIS Schema (SRID 4326) cho Hệ thống Cảnh báo Ea Súp
-- 09 Bảng nghiệp vụ cốt lõi + rating_curves + GIST & B-Tree DESC Indexes + Seed
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Bảng Vùng Hành Chính & Lâm Phần (20 Thôn/Buôn + Tiểu khu 277, 293)
CREATE TABLE IF NOT EXISTS admin_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  zone_type VARCHAR(32) NOT NULL CHECK (zone_type IN ('THÔN', 'BUÔN', 'TIỂU_KHU')),
  avg_elevation_m DOUBLE PRECISION DEFAULT 175.0,
  vulnerable_households INT DEFAULT 0,
  geom Geometry(MultiPolygon, 4326) NOT NULL,
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_zones_geom ON admin_zones USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_admin_zones_type ON admin_zones (zone_type) WHERE deleted_at IS NULL;

-- 2. Bảng Hồ Chứa Thủy Lợi & Đường Đặc Tính Lòng Hồ (rating_curves)
CREATE TABLE IF NOT EXISTS reservoirs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  max_capacity_m3 DOUBLE PRECISION NOT NULL,
  normal_capacity_m3 DOUBLE PRECISION NOT NULL,
  mndbt_m DOUBLE PRECISION NOT NULL,
  alarm_lv1_m DOUBLE PRECISION NOT NULL,
  alarm_lv2_m DOUBLE PRECISION NOT NULL,
  alarm_lv3_m DOUBLE PRECISION NOT NULL,
  geom Geometry(Point, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservoirs_geom ON reservoirs USING GIST (geom);

CREATE TABLE IF NOT EXISTS rating_curves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservoir_id UUID NOT NULL REFERENCES reservoirs(id) ON DELETE CASCADE,
  level_m DOUBLE PRECISION NOT NULL,
  area_ha DOUBLE PRECISION NOT NULL,
  volume_m3 DOUBLE PRECISION NOT NULL,
  UNIQUE (reservoir_id, level_m)
);

-- 3. Bảng Thiết Bị Cảm Biến IoT Thực Địa (ESP32 / Radar / LoRaWAN)
CREATE TABLE IF NOT EXISTS iot_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id VARCHAR(128) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  device_type VARCHAR(32) NOT NULL CHECK (device_type IN ('FIRE_SOIL', 'WATER_LEVEL')),
  zone_id UUID REFERENCES admin_zones(id) ON DELETE SET NULL,
  reservoir_id UUID REFERENCES reservoirs(id) ON DELETE SET NULL,
  geom Geometry(Point, 4326),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_iot_devices_geom ON iot_devices USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_iot_devices_last_seen ON iot_devices (last_seen_at DESC);

-- 4. Bảng Dữ Liệu Quan Trắc Cảm Biến IoT (ESP32 + Mực Nước)
CREATE TABLE IF NOT EXISTS iot_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id VARCHAR(128) NOT NULL REFERENCES iot_devices(device_id) ON DELETE CASCADE,
  fire BOOLEAN NOT NULL DEFAULT FALSE,
  soil1_alert BOOLEAN NOT NULL DEFAULT FALSE,
  soil1_raw INT NOT NULL DEFAULT 0,
  soil1_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  soil2_alert BOOLEAN NOT NULL DEFAULT FALSE,
  soil2_raw INT NOT NULL DEFAULT 0,
  soil2_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  water_level_m DOUBLE PRECISION,
  battery_v DOUBLE PRECISION,
  data_source VARCHAR(32) NOT NULL DEFAULT 'REAL_SENSOR',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_iot_telemetry_recorded_at ON iot_telemetry (recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_iot_telemetry_device_time ON iot_telemetry (device_id, recorded_at DESC);

-- 5. Bảng Dự Báo Tổ Hợp Thời Tiết (Open-Meteo Ensemble 16 thành viên)
CREATE TABLE IF NOT EXISTS weather_ensemble_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_code VARCHAR(64) NOT NULL,
  run_at TIMESTAMPTZ NOT NULL,
  valid_at TIMESTAMPTZ NOT NULL,
  rain_min_mm DOUBLE PRECISION NOT NULL DEFAULT 0,
  rain_p50_mm DOUBLE PRECISION NOT NULL DEFAULT 0,
  rain_max_mm DOUBLE PRECISION NOT NULL DEFAULT 0,
  temp_max_c DOUBLE PRECISION,
  wind_max_kmh DOUBLE PRECISION,
  model_count INT NOT NULL DEFAULT 16,
  UNIQUE (location_code, run_at, valid_at)
);

CREATE INDEX IF NOT EXISTS idx_weather_ensemble_run_at ON weather_ensemble_runs (run_at DESC);
CREATE INDEX IF NOT EXISTS idx_weather_ensemble_valid_at ON weather_ensemble_runs (valid_at DESC);

-- 6. Bảng Điểm Nhiệt Vệ Tinh NASA FIRMS (VIIRS / MODIS)
CREATE TABLE IF NOT EXISTS fire_hotspots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(16) NOT NULL CHECK (source IN ('VIIRS', 'MODIS')),
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  geom Geometry(Point, 4326) NOT NULL,
  frp_mw DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence VARCHAR(32),
  acq_datetime TIMESTAMPTZ NOT NULL,
  matched_zone_id UUID REFERENCES admin_zones(id) ON DELETE SET NULL,
  verify_status VARCHAR(32) NOT NULL DEFAULT 'CHUA_XAC_MINH',
  UNIQUE (source, lat, lon, acq_datetime)
);

CREATE INDEX IF NOT EXISTS idx_fire_hotspots_geom ON fire_hotspots USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_fire_hotspots_acq_datetime ON fire_hotspots (acq_datetime DESC);

-- 7. Bảng Cache Lớp Ảnh Vệ Tinh (Himawari-9 IR / NASA GIBS FIRMS)
CREATE TABLE IF NOT EXISTS satellite_layers_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  layer_code VARCHAR(32) NOT NULL CHECK (layer_code IN ('HIMAWARI9_IR', 'GIBS_FIRMS')),
  tile_url TEXT NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (layer_code, captured_at)
);

CREATE INDEX IF NOT EXISTS idx_satellite_layers_captured_at ON satellite_layers_cache (captured_at DESC);

-- 8. Bảng Bản Tin Cảnh Báo & Truyền Thanh AI
CREATE TABLE IF NOT EXISTS alert_bulletins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  severity VARCHAR(32) NOT NULL CHECK (severity IN ('THEO_DOI', 'CANH_BAO', 'KHAN_CAP')),
  category VARCHAR(32) NOT NULL CHECK (category IN ('LU_LUT', 'CHAY_RUNG', 'HAN_HAN')),
  title VARCHAR(512) NOT NULL,
  summary_text TEXT NOT NULL,
  current_value DOUBLE PRECISION,
  prev_value DOUBLE PRECISION,
  delta_value DOUBLE PRECISION,
  trend VARCHAR(32) NOT NULL CHECK (trend IN ('TANG_NHANH', 'TANG', 'ON_DINH', 'GIAM')),
  data_origin VARCHAR(32) NOT NULL CHECK (data_origin IN ('REAL_SENSOR', 'MODEL_ESTIMATE', 'HYBRID')),
  audio_url TEXT,
  content_hash VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_bulletins_created_at ON alert_bulletins (created_at DESC);

-- 9. Bảng Nhật Ký Chạy Cron Tự Động
CREATE TABLE IF NOT EXISTS cron_execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name VARCHAR(128) NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status VARCHAR(32) NOT NULL,
  records_upserted INT NOT NULL DEFAULT 0,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_cron_execution_logs_started_at ON cron_execution_logs (started_at DESC);

-- =============================================================================
-- SEED DỮ LIỆU CHUẨN XÃ EA SÚP (IDEMPOTENT - ON CONFLICT DO NOTHING)
-- =============================================================================

-- Seed 20 Thôn, Buôn & Tiểu khu 277, 293 (MultiPolygon SRID 4326)
INSERT INTO admin_zones (code, name, zone_type, avg_elevation_m, vulnerable_households, geom)
VALUES
  ('THON_1',       'Thôn 1',         'THÔN',     176.8, 12, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.888, 13.072), 4326), 0.004))),
  ('THON_2',       'Thôn 2',         'THÔN',     177.2, 10, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.893, 13.075), 4326), 0.004))),
  ('THON_3',       'Thôn 3',         'THÔN',     178.9,  8, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.898, 13.071), 4326), 0.004))),
  ('THON_4',       'Thôn 4',         'THÔN',     179.5,  6, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.902, 13.068), 4326), 0.004))),
  ('THON_5',       'Thôn 5',         'THÔN',     173.8, 52, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.878, 13.077), 4326), 0.005))),
  ('THON_6',       'Thôn 6',         'THÔN',     173.5, 58, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.874, 13.081), 4326), 0.005))),
  ('THON_7',       'Thôn 7',         'THÔN',     173.2, 64, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.869, 13.085), 4326), 0.005))),
  ('THON_8',       'Thôn 8',         'THÔN',     172.6, 70, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.865, 13.090), 4326), 0.005))),
  ('THON_9',       'Thôn 9',         'THÔN',     174.1, 46, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.860, 13.096), 4326), 0.005))),
  ('THON_10',      'Thôn 10',        'THÔN',     174.6, 38, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.855, 13.102), 4326), 0.005))),
  ('THON_11',      'Thôn 11',        'THÔN',     175.0, 32, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.851, 13.107), 4326), 0.005))),
  ('THON_12',      'Thôn 12',        'THÔN',     180.8,  5, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.896, 13.058), 4326), 0.004))),
  ('THON_13',      'Thôn 13',        'THÔN',     181.6,  4, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.905, 13.050), 4326), 0.004))),
  ('THANG_LOI',    'Thôn Thắng Lợi', 'THÔN',     177.0, 18, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.884, 13.067), 4326), 0.004))),
  ('DOAN_KET',     'Thôn Đoàn Kết',  'THÔN',     172.4, 85, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.8815, 13.0693), 4326), 0.006))),
  ('HOA_BINH',     'Thôn Hòa Bình',  'THÔN',     178.4, 14, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.889, 13.062), 4326), 0.004))),
  ('BINH_LOI',     'Thôn Bình Lợi',  'THÔN',     174.0, 44, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.875, 13.073), 4326), 0.005))),
  ('BUON_A',       'Buôn A',         'BUÔN',     182.5, 15, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.872, 13.042), 4326), 0.005))),
  ('BUON_B',       'Buôn B',         'BUÔN',     183.8, 12, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.868, 13.035), 4326), 0.005))),
  ('BUON_C',       'Buôn C',         'BUÔN',     184.6, 10, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.864, 13.028), 4326), 0.005))),
  ('TK_277',       'Tiểu khu 277',   'TIỂU_KHU', 205.0,  0, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.880, 12.975), 4326), 0.012))),
  ('TK_293',       'Tiểu khu 293',   'TIỂU_KHU', 212.0,  0, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(107.886961, 12.982216), 4326), 0.012)))
ON CONFLICT (code) DO NOTHING;

-- Seed Hồ Ea Súp Thượng & Hồ Ea Súp Hạ
INSERT INTO reservoirs (code, name, max_capacity_m3, normal_capacity_m3, mndbt_m, alarm_lv1_m, alarm_lv2_m, alarm_lv3_m, geom)
VALUES
  ('HO_EA_SUP_THUONG', 'Hồ Ea Súp Thượng', 146000000, 143054000, 217.58, 217.54, 217.70, 217.85, ST_SetSRID(ST_MakePoint(107.937218, 13.043116), 4326)),
  ('HO_EA_SUP_HA',     'Hồ Ea Súp Hạ',       9250000,   9250000, 196.50, 196.60, 196.95, 197.20, ST_SetSRID(ST_MakePoint(107.894562, 13.056850), 4326))
ON CONFLICT (code) DO NOTHING;

-- Seed đường đặc tính lòng hồ (rating_curves) cho Hồ Ea Súp Thượng & Hồ Ea Súp Hạ
INSERT INTO rating_curves (reservoir_id, level_m, area_ha, volume_m3)
SELECT r.id, v.level_m, v.area_ha, v.volume_m3
FROM reservoirs r
JOIN (
  VALUES
    ('HO_EA_SUP_THUONG', 205.40,  320.0,  11000000.0),
    ('HO_EA_SUP_THUONG', 216.30, 1180.0, 120500000.0),
    ('HO_EA_SUP_THUONG', 217.54, 1320.0, 142500000.0),
    ('HO_EA_SUP_THUONG', 217.58, 1335.0, 143054000.0),
    ('HO_EA_SUP_THUONG', 218.46, 1480.0, 158510000.0),
    ('HO_EA_SUP_HA',     193.40,   85.0,   2100000.0),
    ('HO_EA_SUP_HA',     196.35,  232.0,   8850000.0),
    ('HO_EA_SUP_HA',     196.50,  240.0,   9250000.0),
    ('HO_EA_SUP_HA',     196.95,  265.0,  10830000.0)
) AS v(res_code, level_m, area_ha, volume_m3)
  ON r.code = v.res_code
ON CONFLICT (reservoir_id, level_m) DO NOTHING;

-- Seed thiết bị thực địa ESP32 mặc định
INSERT INTO iot_devices (device_id, name, device_type, zone_id, reservoir_id, geom, is_active)
SELECT
  'tram-thu-nghiem-01',
  'Trạm Thực Địa ESP32 (Lửa IR + Độ ẩm Hồ Thượng/Hạ)',
  'FIRE_SOIL',
  (SELECT id FROM admin_zones WHERE code = 'TK_293' LIMIT 1),
  (SELECT id FROM reservoirs WHERE code = 'HO_EA_SUP_THUONG' LIMIT 1),
  ST_SetSRID(ST_MakePoint(107.886961, 12.982216), 4326),
  TRUE
ON CONFLICT (device_id) DO NOTHING;

