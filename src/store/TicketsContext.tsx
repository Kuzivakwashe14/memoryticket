/**
 * App-wide ticket store: loads tickets/settings/stats from SQLite + photo storage and exposes
 * CRUD, settings and backup actions to the UI.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  DEFAULT_SETTINGS,
  countUniquePlaces,
  deleteTicketRecord,
  generateTicketId,
  getAllTickets,
  getTicketById as getTicketRecordById,
  initDatabase,
  insertTicketRecord,
  isPaperThemeId,
  isPhotoFrameId,
  isPhotoTintId,
  isTicketCategoryId,
  isTicketFontId,
  isTicketFooterStyleId,
  isTicketStyleId,
  loadSettings,
  normalizeRating,
  saveSettings,
  updateTicketRecord,
} from '@/db/database';
import { exportFullBackupZip, pickAndRestoreBackupZip } from '@/services/backup';
import {
  calculatePhotosTotalBytes,
  deletePhoto,
  getPhotoUri as resolvePhotoUri,
  savePhotoFromUri,
} from '@/services/photoStorage';
import type {
  AppSettings,
  BackupRestoreSummary,
  StorageStats,
  Ticket,
  TicketInput,
  TicketUpdateInput,
} from '@/types/ticket';

export interface TicketsContextValue {
  tickets: Ticket[];
  settings: AppSettings;
  stats: StorageStats;
  isLoading: boolean;
  error: string | null;
  refresh(): Promise<void>;
  getTicketById(id: string): Ticket | undefined;
  getPhotoUri(filename: string): string;
  createTicket(input: TicketInput): Promise<Ticket>;
  updateTicket(id: string, patch: TicketUpdateInput): Promise<Ticket | null>;
  deleteTicket(id: string): Promise<void>;
  duplicateTicket(id: string): Promise<Ticket | null>;
  updateSettings(patch: Partial<AppSettings>): Promise<void>;
  exportBackup(): Promise<{ filename: string; ticketCount: number }>;
  restoreBackup(): Promise<BackupRestoreSummary | null>;
}

const EMPTY_STATS: StorageStats = { ticketCount: 0, placesCount: 0, photoBytes: 0 };

const TicketsContext = createContext<TicketsContextValue | null>(null);

function computeStats(tickets: Ticket[]): StorageStats {
  return {
    ticketCount: tickets.length,
    placesCount: countUniquePlaces(tickets),
    photoBytes: calculatePhotosTotalBytes(),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export function TicketsProvider({ children }: { children: React.ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<StorageStats>(EMPTY_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  settingsRef.current = settings;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /** Reloads tickets + stats from storage (used after every mutation). */
  const reloadTickets = useCallback(async (): Promise<Ticket[]> => {
    const next = await getAllTickets();
    if (mountedRef.current) {
      setTickets(next);
      setStats(computeStats(next));
    }
    return next;
  }, []);

  const refresh = useCallback(async () => {
    if (mountedRef.current) setError(null);
    try {
      await initDatabase();
      const [nextTickets, nextSettings] = await Promise.all([getAllTickets(), loadSettings()]);
      if (!mountedRef.current) return;
      setTickets(nextTickets);
      setSettings(nextSettings);
      setStats(computeStats(nextTickets));
    } catch (e) {
      if (mountedRef.current) setError(`Could not load your memories: ${errorMessage(e)}`);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const ticketsById = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);

  const getTicketById = useCallback((id: string) => ticketsById.get(id), [ticketsById]);

  const getPhotoUri = useCallback((filename: string) => resolvePhotoUri(filename), []);

  const createTicket = useCallback(
    async (input: TicketInput): Promise<Ticket> => {
      const title = input.title.trim();
      if (!title) throw new Error('Please give your memory a title.');
      if (!input.photoUri) throw new Error('Please choose a photo for your memory.');

      const id = generateTicketId();
      const photoFilename = await savePhotoFromUri(input.photoUri, id);
      const now = new Date().toISOString();
      const hasCoords =
        typeof input.latitude === 'number' &&
        typeof input.longitude === 'number' &&
        Number.isFinite(input.latitude) &&
        Number.isFinite(input.longitude);

      const ticket: Ticket = {
        id,
        title,
        locationName: normalizeOptionalText(input.locationName),
        latitude: hasCoords ? (input.latitude as number) : null,
        longitude: hasCoords ? (input.longitude as number) : null,
        memoryDate: input.memoryDate,
        quote: normalizeOptionalText(input.quote),
        photoFilename,
        paperTheme: isPaperThemeId(input.paperTheme)
          ? input.paperTheme
          : settingsRef.current.defaultPaperTheme,
        category: isTicketCategoryId(input.category)
          ? input.category
          : settingsRef.current.defaultCategory,
        ticketStyle: isTicketStyleId(input.ticketStyle)
          ? input.ticketStyle
          : settingsRef.current.defaultTicketStyle,
        fontStyle: isTicketFontId(input.fontStyle)
          ? input.fontStyle
          : settingsRef.current.defaultFontStyle,
        photoFrame: isPhotoFrameId(input.photoFrame) ? input.photoFrame : 'sharp',
        photoTint: isPhotoTintId(input.photoTint) ? input.photoTint : 'original',
        footerStyle: isTicketFooterStyleId(input.footerStyle) ? input.footerStyle : 'stamp',
        rating: normalizeRating(input.rating),
        subtitle: normalizeOptionalText(input.subtitle),
        createdAt: now,
        updatedAt: now,
      };

      try {
        await insertTicketRecord(ticket);
      } catch (e) {
        await deletePhoto(photoFilename);
        throw e;
      }
      await reloadTickets();
      return ticket;
    },
    [reloadTickets],
  );

  const updateTicket = useCallback(
    async (id: string, patch: TicketUpdateInput): Promise<Ticket | null> => {
      const existing = await getTicketRecordById(id);
      if (!existing) return null;

      const { photoUri, ...fields } = patch;
      const dbPatch: Partial<Omit<Ticket, 'id' | 'createdAt'>> = {};

      if (fields.title !== undefined) {
        const title = fields.title.trim();
        if (!title) throw new Error('Please give your memory a title.');
        dbPatch.title = title;
      }
      if (fields.locationName !== undefined) dbPatch.locationName = normalizeOptionalText(fields.locationName);
      if (fields.quote !== undefined) dbPatch.quote = normalizeOptionalText(fields.quote);
      if (fields.latitude !== undefined) dbPatch.latitude = fields.latitude;
      if (fields.longitude !== undefined) dbPatch.longitude = fields.longitude;
      if (fields.memoryDate !== undefined) dbPatch.memoryDate = fields.memoryDate;
      if (fields.paperTheme !== undefined && isPaperThemeId(fields.paperTheme)) {
        dbPatch.paperTheme = fields.paperTheme;
      }
      if (fields.category !== undefined && isTicketCategoryId(fields.category)) {
        dbPatch.category = fields.category;
      }
      if (fields.ticketStyle !== undefined && isTicketStyleId(fields.ticketStyle)) {
        dbPatch.ticketStyle = fields.ticketStyle;
      }
      if (fields.fontStyle !== undefined && isTicketFontId(fields.fontStyle)) {
        dbPatch.fontStyle = fields.fontStyle;
      }
      if (fields.photoFrame !== undefined && isPhotoFrameId(fields.photoFrame)) {
        dbPatch.photoFrame = fields.photoFrame;
      }
      if (fields.photoTint !== undefined && isPhotoTintId(fields.photoTint)) {
        dbPatch.photoTint = fields.photoTint;
      }
      if (fields.footerStyle !== undefined && isTicketFooterStyleId(fields.footerStyle)) {
        dbPatch.footerStyle = fields.footerStyle;
      }
      if (fields.rating !== undefined) dbPatch.rating = normalizeRating(fields.rating);
      if (fields.subtitle !== undefined) dbPatch.subtitle = normalizeOptionalText(fields.subtitle);

      let newPhotoFilename: string | null = null;
      const currentPhotoUri = resolvePhotoUri(existing.photoFilename);
      if (photoUri && photoUri !== currentPhotoUri && photoUri !== existing.photoFilename) {
        newPhotoFilename = await savePhotoFromUri(photoUri, id);
        dbPatch.photoFilename = newPhotoFilename;
      }

      let updated: Ticket | null;
      try {
        updated = await updateTicketRecord(id, dbPatch);
      } catch (e) {
        if (newPhotoFilename) await deletePhoto(newPhotoFilename);
        throw e;
      }

      if (!updated) {
        if (newPhotoFilename) await deletePhoto(newPhotoFilename);
        await reloadTickets();
        return null;
      }

      if (newPhotoFilename && existing.photoFilename !== newPhotoFilename) {
        await deletePhoto(existing.photoFilename);
      }
      await reloadTickets();
      return updated;
    },
    [reloadTickets],
  );

  const deleteTicket = useCallback(
    async (id: string): Promise<void> => {
      const existing = (await getTicketRecordById(id)) ?? ticketsById.get(id) ?? null;
      await deleteTicketRecord(id);
      if (existing) await deletePhoto(existing.photoFilename);
      await reloadTickets();
    },
    [reloadTickets, ticketsById],
  );

  const duplicateTicket = useCallback(
    async (id: string): Promise<Ticket | null> => {
      const existing = await getTicketRecordById(id);
      if (!existing) return null;

      const newId = generateTicketId();
      const photoFilename = await savePhotoFromUri(resolvePhotoUri(existing.photoFilename), newId);
      const now = new Date().toISOString();
      const copy: Ticket = {
        ...existing,
        id: newId,
        photoFilename,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await insertTicketRecord(copy);
      } catch (e) {
        await deletePhoto(photoFilename);
        throw e;
      }
      await reloadTickets();
      return copy;
    },
    [reloadTickets],
  );

  const updateSettings = useCallback(async (patch: Partial<AppSettings>): Promise<void> => {
    const previous = settingsRef.current;
    // Optimistic update keeps theme switches instant.
    const optimistic = { ...previous, ...patch };
    settingsRef.current = optimistic;
    setSettings(optimistic);
    try {
      const saved = await saveSettings(patch);
      settingsRef.current = saved;
      if (mountedRef.current) setSettings(saved);
    } catch (e) {
      settingsRef.current = previous;
      if (mountedRef.current) setSettings(previous);
      throw e;
    }
  }, []);

  const exportBackup = useCallback(async () => {
    const all = await getAllTickets();
    return exportFullBackupZip(all);
  }, []);

  const restoreBackup = useCallback(async (): Promise<BackupRestoreSummary | null> => {
    const summary = await pickAndRestoreBackupZip();
    if (summary) await reloadTickets();
    return summary;
  }, [reloadTickets]);

  const value = useMemo<TicketsContextValue>(
    () => ({
      tickets,
      settings,
      stats,
      isLoading,
      error,
      refresh,
      getTicketById,
      getPhotoUri,
      createTicket,
      updateTicket,
      deleteTicket,
      duplicateTicket,
      updateSettings,
      exportBackup,
      restoreBackup,
    }),
    [
      tickets,
      settings,
      stats,
      isLoading,
      error,
      refresh,
      getTicketById,
      getPhotoUri,
      createTicket,
      updateTicket,
      deleteTicket,
      duplicateTicket,
      updateSettings,
      exportBackup,
      restoreBackup,
    ],
  );

  return <TicketsContext.Provider value={value}>{children}</TicketsContext.Provider>;
}

export function useTickets(): TicketsContextValue {
  const ctx = useContext(TicketsContext);
  if (!ctx) {
    throw new Error('useTickets() must be used inside <TicketsProvider>.');
  }
  return ctx;
}
