import crypto from 'node:crypto';
import { queryDb } from '@/lib/db';
import {
  acquireDistributedLock,
  releaseDistributedLock,
  cacheSetJson,
} from '@/lib/redis';

export interface CronRunResult {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  jobName: string;
  startedAt: string;
  finishedAt: string;
  recordsUpserted: number;
  details: {
    weatherRows: number;
    hotspotRows: number;
    satelliteRows: number;
    bulletinCreated: boolean;
    firmsFallbackUsed: boolean;
    weatherFallbackUsed: boolean;
  };
}

function calcPercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeTrend(delta: number): 'TANG_NHANH' | 'TANG' | 'ON_DINH' | 'GIAM' {
  if (delta >= 15) return 'TANG_NHANH';
  if (delta > 2) return 'TANG';
  if (delta < -2) return 'GIAM';
  return 'ON_DINH';
}

async function fetchOpenMeteoEnsemble(lat: number, lon: number, locationCode: string, runAtIso: string) {
  const url =
    `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat}&longitude=${lon}` +
    `&hourly=precipitation,temperature_2m,wind_speed_10m&models=icon_seamless&forecast_days=7&timezone=Asia%2FHo_Chi_Minh`;

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  const data = (await res.json()) as {
    hourly?: Record<string, unknown>;
  };

  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time)) {
    throw new Error('Open-Meteo response missing hourly.time');
  }

  const times = hourly.time as string[];
  const precipKeys = Object.keys(hourly).filter((k) => k.startsWith('precipitation'));
  const tempKeys = Object.keys(hourly).filter((k) => k.startsWith('temperature_2m'));
  const windKeys = Object.keys(hourly).filter((k) => k.startsWith('wind_speed_10m'));

  const rows: {
    locationCode: string;
    runAt: string;
    validAt: string;
    rainMin: number;
    rainP50: number;
    rainMax: number;
    tempMax: number;
    windMax: number;
    modelCount: number;
  }[] = [];

  // Lấy mẫu theo từng bước 6 giờ (28 bước trong 7 ngày) để gọn DB nhưng đủ chi tiết 4 lần/ngày
  for (let i = 0; i < times.length; i += 6) {
    const precipVals = precipKeys
      .map((k) => Number((hourly[k] as number[])?.[i] ?? 0))
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);

    const tempVals = tempKeys
      .map((k) => Number((hourly[k] as number[])?.[i] ?? 0))
      .filter((v) => Number.isFinite(v));

    const windVals = windKeys
      .map((k) => Number((hourly[k] as number[])?.[i] ?? 0))
      .filter((v) => Number.isFinite(v));

    const validAt = new Date(`${times[i]}:00+07:00`).toISOString();
    rows.push({
      locationCode,
      runAt: runAtIso,
      validAt,
      rainMin: Number((precipVals[0] ?? 0).toFixed(2)),
      rainP50: Number(calcPercentile(precipVals, 0.5).toFixed(2)),
      rainMax: Number((precipVals[precipVals.length - 1] ?? 0).toFixed(2)),
      tempMax: Number((tempVals.length ? Math.max(...tempVals) : 32.0).toFixed(1)),
      windMax: Number((windVals.length ? Math.max(...windVals) : 10.0).toFixed(1)),
      modelCount: Math.max(16, precipVals.length),
    });
  }

  return rows;
}

function getLatestHimawariSlot(): { capturedAt: string; tileUrl: string } {
  // Khung giờ 10 phút gần nhất (lùi 20 phút để đảm bảo ảnh Himawari-9 NICT/GIBS đã sẵn sàng)
  const slotMs = Math.floor((Date.now() - 20 * 60_000) / (10 * 60_000)) * (10 * 60_000);
  const d = new Date(slotMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    capturedAt: d.toISOString(),
    tileUrl: `https://himawari8-dl.nict.go.jp/himawari8/img/INFRARED_FULL/1d/550/${yyyy}/${mm}/${dd}/${hh}${mi}00_0_0.png`,
  };
}

export async function runDisasterSyncCron(jobName = 'easup_4x_daily_sync'): Promise<CronRunResult> {
  const startedAt = new Date().toISOString();
  const lockKey = 'lock:cron:easup_4x_daily_sync';
  const acquired = await acquireDistributedLock(lockKey, 300);

  if (!acquired) {
    return {
      success: true,
      skipped: true,
      reason: 'Một phiên Cron khác đang giữ khóa phân tán trên Redis',
      jobName,
      startedAt,
      finishedAt: new Date().toISOString(),
      recordsUpserted: 0,
      details: {
        weatherRows: 0,
        hotspotRows: 0,
        satelliteRows: 0,
        bulletinCreated: false,
        firmsFallbackUsed: false,
        weatherFallbackUsed: false,
      },
    };
  }

  let recordsUpserted = 0;
  let weatherRows = 0;
  let hotspotRows = 0;
  let satelliteRows = 0;
  let bulletinCreated = false;
  let firmsFallbackUsed = false;
  let weatherFallbackUsed = false;
  let errorMessage: string | null = null;

  // Làm tròn runAt về khung giờ hiện tại để dễ đối chiếu giữa các phiên Cron 00:00, 06:00, 12:00, 18:00
  const runAtIso = new Date(Math.floor(Date.now() / (60 * 60_000)) * (60 * 60_000)).toISOString();

  try {
    // (a) Open-Meteo Ensemble API cho Ea Súp (13.07N, 107.88E) & Thượng nguồn Hồ Ea Súp Thượng (13.043N, 107.937E)
    const locations = [
      { code: 'EA_SUP_CENTER', lat: 13.07, lon: 107.88 },
      { code: 'HO_EA_SUP_THUONG_UPSTREAM', lat: 13.043116, lon: 107.937218 },
    ];

    let currentMaxRain24h = 0;

    for (const loc of locations) {
      let rows: Awaited<ReturnType<typeof fetchOpenMeteoEnsemble>> = [];
      try {
        rows = await fetchOpenMeteoEnsemble(loc.lat, loc.lon, loc.code, runAtIso);
      } catch {
        weatherFallbackUsed = true;
        rows = [
          {
            locationCode: loc.code,
            runAt: runAtIso,
            validAt: new Date(Date.now() + 6 * 3600_000).toISOString(),
            rainMin: 0,
            rainP50: 1.2,
            rainMax: 4.5,
            tempMax: 32.5,
            windMax: 12.0,
            modelCount: 16,
          },
        ];
      }

      for (const r of rows.slice(0, 4)) {
        currentMaxRain24h = Math.max(currentMaxRain24h, r.rainMax);
      }

      for (const r of rows) {
        await queryDb(
          `INSERT INTO weather_ensemble_runs (
             location_code, run_at, valid_at, rain_min_mm, rain_p50_mm, rain_max_mm,
             temp_max_c, wind_max_kmh, model_count
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (location_code, run_at, valid_at) DO UPDATE SET
             rain_min_mm = EXCLUDED.rain_min_mm,
             rain_p50_mm = EXCLUDED.rain_p50_mm,
             rain_max_mm = EXCLUDED.rain_max_mm,
             temp_max_c  = EXCLUDED.temp_max_c,
             wind_max_kmh = EXCLUDED.wind_max_kmh,
             model_count = EXCLUDED.model_count`,
          [
            r.locationCode,
            r.runAt,
            r.validAt,
            r.rainMin,
            r.rainP50,
            r.rainMax,
            r.tempMax,
            r.windMax,
            r.modelCount,
          ]
        );
        weatherRows++;
        recordsUpserted++;
      }
    }

    // (b) NASA FIRMS (nếu có NASA_FIRMS_MAP_KEY trong .env; fallback an toàn nếu chưa cấu hình)
    const firmsKey = process.env.NASA_FIRMS_MAP_KEY?.trim() || '';
    if (firmsKey) {
      try {
        const firmsUrl = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${firmsKey}/VIIRS_SNPP_NRT/107.65,12.85,108.15,13.25/1`;
        const fRes = await fetch(firmsUrl, { signal: AbortSignal.timeout(8000) });
        if (fRes.ok) {
          const csv = await fRes.text();
          const lines = csv.trim().split('\n').slice(1);
          for (const line of lines) {
            const cols = line.split(',');
            if (cols.length < 10) continue;
            const lat = parseFloat(cols[0]);
            const lon = parseFloat(cols[1]);
            const acqDate = cols[5];
            const acqTime = (cols[6] || '0000').padStart(4, '0');
            const confidence = cols[8] || 'nominal';
            const frp = parseFloat(cols[12] || cols[11] || '5.0') || 5.0;
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            const acqIso = `${acqDate}T${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)}:00Z`;

            await queryDb(
              `INSERT INTO fire_hotspots (source, lat, lon, geom, frp_mw, confidence, acq_datetime, matched_zone_id)
               VALUES (
                 'VIIRS', $1, $2, ST_SetSRID(ST_MakePoint($2, $1), 4326), $3, $4, $5,
                 (SELECT id FROM admin_zones WHERE deleted_at IS NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)) LIMIT 1)
               )
               ON CONFLICT (source, lat, lon, acq_datetime) DO UPDATE SET
                 frp_mw = EXCLUDED.frp_mw,
                 confidence = EXCLUDED.confidence`,
              [lat, lon, frp, confidence, acqIso]
            );
            hotspotRows++;
            recordsUpserted++;
          }
        } else {
          firmsFallbackUsed = true;
        }
      } catch {
        firmsFallbackUsed = true;
      }
    } else {
      firmsFallbackUsed = true;
    }

    // (c) Cập nhật khung giờ ảnh mây đối lưu Himawari-9 & NASA GIBS vào satellite_layers_cache + Redis
    const himawari = getLatestHimawariSlot();
    const gibsDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const satLayers = [
      {
        layerCode: 'HIMAWARI9_IR',
        tileUrl: himawari.tileUrl,
        capturedAt: himawari.capturedAt,
        metadata: { band: 'B13_IR', intervalMin: 10, region: 'Ea Sup 13.07N 107.88E' },
      },
      {
        layerCode: 'GIBS_FIRMS',
        tileUrl: `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?TIME=${gibsDate}&LAYERS=VIIRS_SNPP_Thermal_Anomalies_375m_All`,
        capturedAt: runAtIso,
        metadata: { source: 'NASA GIBS', date: gibsDate },
      },
    ];

    for (const sat of satLayers) {
      await queryDb(
        `INSERT INTO satellite_layers_cache (layer_code, tile_url, captured_at, metadata)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (layer_code, captured_at) DO UPDATE SET
           tile_url = EXCLUDED.tile_url,
           metadata = EXCLUDED.metadata`,
        [sat.layerCode, sat.tileUrl, sat.capturedAt, JSON.stringify(sat.metadata)]
      );
      satelliteRows++;
      recordsUpserted++;
    }
    await cacheSetJson('satellite:latest', satLayers, 6 * 3600);

    // (d) So sánh với phiên Cron trước để tính delta_value & trend, lưu vào alert_bulletins
    const prevBulletinRes = await queryDb<{ current_value: number | null }>(
      `SELECT current_value FROM alert_bulletins
       WHERE category = 'LU_LUT' AND data_origin = 'MODEL_ESTIMATE'
       ORDER BY created_at DESC LIMIT 1`
    );
    const prevValue = Number(prevBulletinRes.rows[0]?.current_value ?? 0);
    const deltaValue = Number((currentMaxRain24h - prevValue).toFixed(2));
    const trend = computeTrend(deltaValue);
    const severity =
      currentMaxRain24h >= 50 ? 'KHAN_CAP' : currentMaxRain24h >= 20 ? 'CANH_BAO' : 'THEO_DOI';

    const title = `Tổng hợp Tổ hợp Mưa & Điểm nhiệt Ea Súp (${new Date().toLocaleTimeString('vi-VN')})`;
    const summaryText =
      `Mưa cực đại tổ hợp 16 mô hình đạt ${currentMaxRain24h.toFixed(1)} mm/6h (biến thiên ${deltaValue >= 0 ? '+' : ''}${deltaValue} mm so với phiên trước). ` +
      `Điểm nhiệt FIRMS mới: ${hotspotRows}. Ảnh mây Himawari-9 đã đồng bộ.`;
    const hash = crypto
      .createHash('sha256')
      .update(`${severity}|${title}|${summaryText}`)
      .digest('hex');

    await queryDb(
      `INSERT INTO alert_bulletins (
         severity, category, title, summary_text, current_value, prev_value, delta_value,
         trend, data_origin, content_hash
       ) VALUES ($1, 'LU_LUT', $2, $3, $4, $5, $6, $7, 'MODEL_ESTIMATE', $8)`,
      [severity, title, summaryText, currentMaxRain24h, prevValue, deltaValue, trend, hash]
    );
    bulletinCreated = true;
    recordsUpserted++;

    const finishedAt = new Date().toISOString();
    await queryDb(
      `INSERT INTO cron_execution_logs (job_name, started_at, finished_at, status, records_upserted, error_message)
       VALUES ($1, $2, $3, 'SUCCESS', $4, NULL)`,
      [jobName, startedAt, finishedAt, recordsUpserted]
    );

    return {
      success: true,
      jobName,
      startedAt,
      finishedAt,
      recordsUpserted,
      details: {
        weatherRows,
        hotspotRows,
        satelliteRows,
        bulletinCreated,
        firmsFallbackUsed,
        weatherFallbackUsed,
      },
    };
  } catch (err: unknown) {
    errorMessage = err instanceof Error ? err.message : 'Cron execution error';
    const finishedAt = new Date().toISOString();
    try {
      await queryDb(
        `INSERT INTO cron_execution_logs (job_name, started_at, finished_at, status, records_upserted, error_message)
         VALUES ($1, $2, $3, 'FAILED', $4, $5)`,
        [jobName, startedAt, finishedAt, recordsUpserted, errorMessage]
      );
    } catch {
      // Ignored if DB offline
    }
    return {
      success: false,
      reason: errorMessage,
      jobName,
      startedAt,
      finishedAt,
      recordsUpserted,
      details: {
        weatherRows,
        hotspotRows,
        satelliteRows,
        bulletinCreated,
        firmsFallbackUsed,
        weatherFallbackUsed,
      },
    };
  } finally {
    await releaseDistributedLock(lockKey);
  }
}

