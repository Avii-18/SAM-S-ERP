import express from 'express';
import crypto from 'crypto';
import { asc, desc, eq } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../../config/database.ts';
import { ENV } from '../../config/env.ts';
import { projectLocationLogs, projects } from '../../../../src/db/schema.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';
import { getClientIp } from '../../utils/crypto.ts';
import { requireAuth, requireModulePermission } from '../../middleware/authMiddleware.ts';

export const mapsRouter = express.Router();

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function getMapsApiKey(): string {
  const key = (ENV.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY') return '';
  return key;
}

function isCacheFresh(geocodedAt: string | null | undefined): boolean {
  if (!geocodedAt) return false;
  const ts = Date.parse(geocodedAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts < THIRTY_DAYS_MS;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function formatProjectLocationRow(r: typeof projects.$inferSelect) {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    city: r.city,
    location: r.location,
    siteName: r.siteName,
    status: r.status,
    progress: r.progress,
    workforceCount: r.workforceCount,
    pendingApprovalsCount: r.pendingApprovalsCount,
    isCustom: r.isCustom === 1,
    latitude: r.latitude,
    longitude: r.longitude,
    formattedAddress: r.formattedAddress,
    placeId: r.placeId,
    geofenceRadiusM: r.geofenceRadiusM || 350,
    geocodedAt: r.geocodedAt,
    updatedAt: r.updatedAt,
  };
}

async function geocodeAddressServer(address: string, apiKey: string): Promise<{
  ok: boolean;
  quotaExceeded?: boolean;
  notFound?: boolean;
  error?: string;
  latitude?: number;
  longitude?: number;
  formattedAddress?: string;
  placeId?: string;
}> {
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', address);
  url.searchParams.set('region', 'in');
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString());
  const payload = (await response.json().catch(() => ({}))) as {
    status?: string;
    error_message?: string;
    results?: Array<{
      formatted_address?: string;
      place_id?: string;
      geometry?: { location?: { lat?: number; lng?: number } };
    }>;
  };

  if (
    response.status === 429 ||
    payload.status === 'OVER_QUERY_LIMIT' ||
    payload.status === 'OVER_DAILY_LIMIT'
  ) {
    return {
      ok: false,
      quotaExceeded: true,
      error: payload.error_message || 'Google Maps Platform Geocoding quota exceeded.',
    };
  }

  if (payload.status === 'ZERO_RESULTS') {
    return {
      ok: false,
      notFound: true,
      error: 'No geographic coordinates matched that address.',
    };
  }

  const first = payload.results?.[0];
  const lat = first?.geometry?.location?.lat;
  const lng = first?.geometry?.location?.lng;
  if (!response.ok || payload.status !== 'OK' || typeof lat !== 'number' || typeof lng !== 'number') {
    return {
      ok: false,
      error: payload.error_message || `Geocoding failed (${payload.status || response.status}).`,
    };
  }

  return {
    ok: true,
    latitude: lat,
    longitude: lng,
    formattedAddress: first?.formatted_address || address,
    placeId: first?.place_id || undefined,
  };
}

mapsRouter.get('/client-config', requireAuth, (_req, res) => {
  const apiKey = getMapsApiKey();
  return res.json({
    configured: Boolean(apiKey),
    apiKey,
  });
});

mapsRouter.get('/projects', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const autoGeocode = req.query.autoGeocode === 'true';
    const apiKey = getMapsApiKey();
    let quotaExceeded = false;

    let rows = await db.select().from(projects).orderBy(asc(projects.isCustom), asc(projects.id));

    if (autoGeocode && apiKey) {
      const now = new Date().toISOString();
      for (const row of rows) {
        const hasCoords = typeof row.latitude === 'number' && typeof row.longitude === 'number';
        if (hasCoords && isCacheFresh(row.geocodedAt)) {
          continue;
        }
        const queryAddr = row.location.includes('India')
          ? row.location
          : `${row.location}, ${row.city}, India`;
        const geo = await geocodeAddressServer(queryAddr, apiKey);
        if (geo.quotaExceeded) {
          quotaExceeded = true;
          break;
        }
        if (geo.ok && typeof geo.latitude === 'number' && typeof geo.longitude === 'number') {
          await db
            .update(projects)
            .set({
              latitude: geo.latitude,
              longitude: geo.longitude,
              formattedAddress: geo.formattedAddress || row.location,
              placeId: geo.placeId || row.placeId,
              geocodedAt: now,
              updatedAt: now,
            })
            .where(eq(projects.id, row.id));
        }
      }
      rows = await db.select().from(projects).orderBy(asc(projects.isCustom), asc(projects.id));
    }

    return res.json({
      projects: rows.map(formatProjectLocationRow),
      quotaExceeded,
      mapsConfigured: Boolean(apiKey),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading project locations.',
    });
  }
});

mapsRouter.post('/geocode', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const apiKey = getMapsApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
    }

    const { address, projectId, geofenceRadiusM } = req.body as {
      address?: string;
      projectId?: string;
      geofenceRadiusM?: number;
    };

    const cleanAddr = (address || '').trim();
    if (!cleanAddr) {
      return res.status(400).json({ error: 'Address is required for geocoding.' });
    }

    const geo = await geocodeAddressServer(cleanAddr, apiKey);
    if (geo.quotaExceeded) {
      return res.status(429).json({ error: geo.error, quotaExceeded: true });
    }
    if (!geo.ok || typeof geo.latitude !== 'number' || typeof geo.longitude !== 'number') {
      return res.status(geo.notFound ? 404 : 400).json({ error: geo.error || 'Geocoding failed.' });
    }

    const now = new Date().toISOString();
    if (projectId) {
      const existingRows = await db
        .select({
          id: projects.id,
          name: projects.name,
          geofenceRadiusM: projects.geofenceRadiusM,
        })
        .from(projects)
        .where(eq(projects.id, projectId))
        .limit(1);

      const existing = existingRows[0];
      if (existing) {
        const radius =
          typeof geofenceRadiusM === 'number' && geofenceRadiusM >= 50 && geofenceRadiusM <= 10000
            ? Math.round(geofenceRadiusM)
            : existing.geofenceRadiusM || 350;

        await db
          .update(projects)
          .set({
            latitude: geo.latitude,
            longitude: geo.longitude,
            formattedAddress: geo.formattedAddress || cleanAddr,
            placeId: geo.placeId || null,
            geofenceRadiusM: radius,
            geocodedAt: now,
            updatedAt: now,
          })
          .where(eq(projects.id, projectId));

        const logId = `LOC-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        await db.insert(projectLocationLogs).values({
          id: logId,
          projectId: existing.id,
          projectName: existing.name,
          userId: actor.id,
          username: actor.username,
          fullName: actor.full_name,
          employeeId: actor.emp_code || '',
          eventType: 'SITE_PIN_UPDATE',
          latitude: geo.latitude,
          longitude: geo.longitude,
          distanceFromSiteM: 0,
          insideGeofence: 1,
          resolvedAddress: geo.formattedAddress || cleanAddr,
          notes: `Geocoded & verified project site pin (${radius}m geofence)`,
          trackedAt: now,
        });

        await recordUserActivity({
          userId: actor.id,
          username: actor.username,
          userName: actor.full_name,
          employeeId: actor.emp_code,
          moduleKey: 'site_operations',
          moduleName: 'Site Operations',
          actionType: 'UPDATE',
          description: `Verified GPS coordinates for ${existing.name}`,
          projectId: existing.id,
          projectName: existing.name,
          recordId: logId,
          ipAddress: ip,
        });
      }
    }

    return res.json({
      latitude: geo.latitude,
      longitude: geo.longitude,
      formattedAddress: geo.formattedAddress,
      placeId: geo.placeId,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Geocoding failed.',
    });
  }
});

mapsRouter.post('/reverse-geocode', requireAuth, async (req, res) => {
  try {
    const apiKey = getMapsApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
    }
    const { lat, lng } = req.body as { lat?: number; lng?: number };
    if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: 'Valid numeric lat and lng are required.' });
    }

    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('latlng', `${lat},${lng}`);
    url.searchParams.set('key', apiKey);

    const response = await fetch(url.toString());
    const payload = (await response.json().catch(() => ({}))) as {
      status?: string;
      error_message?: string;
      results?: Array<{ formatted_address?: string; place_id?: string }>;
    };

    if (
      response.status === 429 ||
      payload.status === 'OVER_QUERY_LIMIT' ||
      payload.status === 'OVER_DAILY_LIMIT'
    ) {
      return res.status(429).json({
        error: payload.error_message || 'Google Maps Platform Reverse Geocoding quota exceeded.',
        quotaExceeded: true,
      });
    }

    if (payload.status === 'ZERO_RESULTS') {
      return res.status(404).json({ error: 'No street address found at these coordinates.' });
    }

    const first = payload.results?.[0];
    if (!response.ok || payload.status !== 'OK' || !first) {
      return res.status(400).json({
        error: payload.error_message || `Reverse geocoding failed (${payload.status || response.status}).`,
      });
    }

    return res.json({
      formattedAddress: first.formatted_address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      placeId: first.place_id || null,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Reverse geocoding failed.',
    });
  }
});

mapsRouter.post(
  '/update-pin',
  requireAuth,
  requireModulePermission('site_operations', 'edit'),
  async (req, res) => {
    try {
      await ensureDatabaseReady();
      const actor = req.auth!.user;
      const ip = getClientIp(req);
      const {
        projectId,
        code,
        name,
        city,
        location,
        siteName,
        status,
        progress,
        workforceCount,
        latitude,
        longitude,
        formattedAddress,
        placeId,
        geofenceRadiusM,
      } = req.body as {
        projectId?: string;
        code?: string;
        name?: string;
        city?: string;
        location?: string;
        siteName?: string;
        status?: string;
        progress?: number;
        workforceCount?: number;
        latitude?: number;
        longitude?: number;
        formattedAddress?: string;
        placeId?: string;
        geofenceRadiusM?: number;
      };

      if (!projectId || typeof latitude !== 'number' || typeof longitude !== 'number') {
        return res.status(400).json({ error: 'projectId, latitude, and longitude are required.' });
      }

      const radius =
        typeof geofenceRadiusM === 'number' && geofenceRadiusM >= 50 && geofenceRadiusM <= 10000
          ? Math.round(geofenceRadiusM)
          : 350;
      const now = new Date().toISOString();

      const existingRows = await db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .where(eq(projects.id, projectId))
        .limit(1);
      const existing = existingRows[0];

      if (!existing) {
        await db.insert(projects).values({
          id: projectId,
          code: code || projectId,
          name: name || 'Project Site',
          city: city || 'Mumbai',
          location: location || formattedAddress || 'Project Site',
          siteName: siteName || `${name || 'Project'} Site`,
          status: status || 'On Track',
          progress: Math.round(Number(progress || 0)),
          workforceCount: Math.round(Number(workforceCount || 0)),
          pendingApprovalsCount: 0,
          isCustom: 1,
          latitude,
          longitude,
          formattedAddress: formattedAddress || location || null,
          placeId: placeId || null,
          geofenceRadiusM: radius,
          geocodedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      } else {
        await db
          .update(projects)
          .set({
            latitude,
            longitude,
            ...(formattedAddress ? { formattedAddress } : {}),
            ...(placeId ? { placeId } : {}),
            geofenceRadiusM: radius,
            geocodedAt: now,
            updatedAt: now,
          })
          .where(eq(projects.id, projectId));
      }

      const projectName = existing?.name || name || projectId;
      const logId = `LOC-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      await db.insert(projectLocationLogs).values({
        id: logId,
        projectId,
        projectName,
        userId: actor.id,
        username: actor.username,
        fullName: actor.full_name,
        employeeId: actor.emp_code || '',
        eventType: 'SITE_PIN_UPDATE',
        latitude,
        longitude,
        distanceFromSiteM: 0,
        insideGeofence: 1,
        resolvedAddress: formattedAddress || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        notes: `Updated project site pin (${radius}m geofence)`,
        trackedAt: now,
      });

      await recordUserActivity({
        userId: actor.id,
        username: actor.username,
        userName: actor.full_name,
        employeeId: actor.emp_code,
        moduleKey: 'site_operations',
        moduleName: 'Site Operations',
        actionType: 'UPDATE',
        description: `Updated site location pin & ${radius}m geofence for ${projectName}`,
        projectId,
        projectName,
        recordId: logId,
        ipAddress: ip,
      });

      const updatedRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
      return res.json({ ok: true, project: updatedRows[0] ? formatProjectLocationRow(updatedRows[0]) : null });
    } catch (err: unknown) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed updating project pin.',
      });
    }
  }
);

mapsRouter.post('/route', requireAuth, async (req, res) => {
  try {
    const apiKey = getMapsApiKey();
    if (!apiKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
    }

    const { origin, destination, travelMode } = req.body as {
      origin?: { lat: number; lng: number };
      destination?: { lat: number; lng: number };
      travelMode?: 'DRIVE' | 'TWO_WHEELER' | 'WALK' | 'TRANSIT';
    };

    if (
      !origin ||
      !destination ||
      typeof origin.lat !== 'number' ||
      typeof origin.lng !== 'number' ||
      typeof destination.lat !== 'number' ||
      typeof destination.lng !== 'number'
    ) {
      return res.status(400).json({ error: 'Valid numeric origin and destination coordinates are required.' });
    }

    const mode = travelMode || 'DRIVE';
    const bodyPayload: Record<string, unknown> = {
      origin: {
        location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
      },
      destination: {
        location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
      },
      travelMode: mode,
      languageCode: 'en-US',
      units: 'METRIC',
    };

    if (mode === 'DRIVE' || mode === 'TWO_WHEELER') {
      bodyPayload.routingPreference = 'TRAFFIC_AWARE';
    }

    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.duration',
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: { status?: string; message?: string };
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
      }>;
    };

    if (response.status === 429 || data.error?.status === 'RESOURCE_EXHAUSTED') {
      return res.status(429).json({
        error: data.error?.message || 'Google Maps Routes API quota exceeded.',
        quotaExceeded: true,
      });
    }

    const primaryRoute = data.routes?.[0];
    if (!response.ok || !primaryRoute) {
      return res.status(response.ok ? 404 : response.status).json({
        error: data.error?.message || 'No drivable route found between these coordinates.',
      });
    }

    return res.json({
      distanceMeters: primaryRoute.distanceMeters || 0,
      duration: primaryRoute.duration || '0s',
      encodedPolyline: primaryRoute.polyline?.encodedPolyline || '',
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed computing route.',
    });
  }
});

mapsRouter.get('/tracking-logs', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';
    const rows = projectId
      ? await db
          .select()
          .from(projectLocationLogs)
          .where(eq(projectLocationLogs.projectId, projectId))
          .orderBy(desc(projectLocationLogs.trackedAt))
          .limit(60)
      : await db
          .select()
          .from(projectLocationLogs)
          .orderBy(desc(projectLocationLogs.trackedAt))
          .limit(80);

    return res.json({
      logs: rows.map((r) => ({
        id: r.id,
        projectId: r.projectId,
        projectName: r.projectName,
        userId: r.userId,
        username: r.username,
        fullName: r.fullName,
        employeeId: r.employeeId,
        eventType: r.eventType,
        latitude: r.latitude,
        longitude: r.longitude,
        accuracyM: r.accuracyM,
        distanceFromSiteM: r.distanceFromSiteM,
        insideGeofence: Boolean(r.insideGeofence),
        resolvedAddress: r.resolvedAddress,
        notes: r.notes,
        trackedAt: r.trackedAt,
      })),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading location tracking logs.',
    });
  }
});

mapsRouter.post('/track-location', requireAuth, async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const {
      projectId,
      projectName,
      eventType,
      latitude,
      longitude,
      accuracyM,
      resolvedAddress,
      notes,
    } = req.body as {
      projectId?: string;
      projectName?: string;
      eventType?: 'GPS_CHECKIN' | 'LIVE_PING' | 'DISPATCH_ROUTE';
      latitude?: number;
      longitude?: number;
      accuracyM?: number;
      resolvedAddress?: string;
      notes?: string;
    };

    if (!projectId || typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({ error: 'projectId, latitude, and longitude are required.' });
    }

    const projRows = await db
      .select({
        id: projects.id,
        name: projects.name,
        latitude: projects.latitude,
        longitude: projects.longitude,
        geofenceRadiusM: projects.geofenceRadiusM,
      })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);
    const projRow = projRows[0];
    if (!projRow) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    let distanceMeters: number | null = null;
    let insideGeofence = 0;

    if (typeof projRow.latitude === 'number' && typeof projRow.longitude === 'number') {
      distanceMeters = haversineMeters(latitude, longitude, projRow.latitude, projRow.longitude);
      insideGeofence = distanceMeters <= (projRow.geofenceRadiusM || 350) ? 1 : 0;
    }

    const resolvedName = projRow.name || projectName || projectId;
    const validType =
      eventType === 'LIVE_PING' || eventType === 'DISPATCH_ROUTE' ? eventType : 'GPS_CHECKIN';
    const now = new Date().toISOString();
    const logId = `LOC-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    await db.insert(projectLocationLogs).values({
      id: logId,
      projectId,
      projectName: resolvedName,
      userId: actor.id,
      username: actor.username,
      fullName: actor.full_name,
      employeeId: actor.emp_code || '',
      eventType: validType,
      latitude,
      longitude,
      accuracyM: typeof accuracyM === 'number' ? Math.round(accuracyM) : null,
      distanceFromSiteM: distanceMeters,
      insideGeofence,
      resolvedAddress: resolvedAddress || null,
      notes: notes || null,
      trackedAt: now,
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'site_operations',
      moduleName: 'Site Operations',
      actionType: validType === 'GPS_CHECKIN' ? 'CREATE' : 'MODULE_ACCESS',
      description:
        validType === 'GPS_CHECKIN'
          ? `Site GPS check-in at ${resolvedName}${
              distanceMeters !== null ? ` (${distanceMeters}m from site pin)` : ''
            }`
          : `Logged GPS location update for ${resolvedName}`,
      projectId,
      projectName: resolvedName,
      recordId: logId,
      ipAddress: ip,
    });

    return res.status(201).json({
      ok: true,
      log: {
        id: logId,
        projectId,
        projectName: resolvedName,
        userId: actor.id,
        username: actor.username,
        fullName: actor.full_name,
        employeeId: actor.emp_code || '',
        eventType: validType,
        latitude,
        longitude,
        accuracyM: typeof accuracyM === 'number' ? Math.round(accuracyM) : null,
        distanceFromSiteM: distanceMeters,
        insideGeofence: Boolean(insideGeofence),
        resolvedAddress: resolvedAddress || null,
        notes: notes || null,
        trackedAt: now,
      },
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed recording GPS check-in.',
    });
  }
});
