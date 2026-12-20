import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DailyRecord } from '../shared/stats';

interface AppDB extends DBSchema {
  daily: {
    key: string;
    value: DailyRecord;
    indexes: { 'by-date': string };
  };
}

export const DB_NAME = 'ai-privacy-guard';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<AppDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<AppDB>> {
  dbPromise ??= openDB<AppDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const store = db.createObjectStore('daily', { keyPath: 'key' });
      store.createIndex('by-date', 'date');
    },
  });
  return dbPromise;
}

export function resetDatabaseForTests(): void {
  void dbPromise?.then((db) => db.close());
  dbPromise = null;
}