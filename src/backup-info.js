// Pure helpers for backup age, storage usage and backup reminders. No DOM or
// storage access at module load, so these can be unit-tested directly.

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_BACKUP_REMINDER_DAYS = 7;

export function backupAgeInfo(lastBackupAt, nowMs = Date.now()) {
  const text = typeof lastBackupAt === 'string' ? lastBackupAt : '';
  const parsed = text ? Date.parse(text) : NaN;
  if (!text || !Number.isFinite(parsed)) {
    return { hasBackup: false, lastAt: '', daysAgo: null, stale: true };
  }
  const elapsed = Math.max(0, Number(nowMs) - parsed);
  const daysAgo = Math.floor(elapsed / DAY_MS);
  return { hasBackup: true, lastAt: text, daysAgo, stale: daysAgo >= DEFAULT_BACKUP_REMINDER_DAYS };
}

export function backupReminder(lastBackupAt, { hasRecords = false, nowMs = Date.now(), staleDays = DEFAULT_BACKUP_REMINDER_DAYS } = {}) {
  if (!hasRecords) return null;
  const info = backupAgeInfo(lastBackupAt, nowMs);
  if (!info.hasBackup) {
    return {
      tone: 'warn',
      title: 'No backup yet',
      message: 'Your practice records live only in this browser. Download a backup so a cleared cache or another device does not lose them.',
    };
  }
  if ((info.daysAgo ?? 0) >= staleDays) {
    return {
      tone: 'warn',
      title: 'Time for a fresh backup',
      message: `Your last backup was ${info.daysAgo} day${info.daysAgo === 1 ? '' : 's'} ago. Download a fresh backup before clearing browser data or resetting practice books.`,
    };
  }
  return null;
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = n / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[unit]}`;
}

// Sums the size of localStorage entries (approximate UTF-16 byte count).
// Works with browser Storage and with tiny test doubles that implement
// length/key/getItem.
export function storageUsageFromEntries(entries) {
  let bytes = 0;
  for (const [key, value] of entries || []) {
    if (!String(key).startsWith('taxpractice')) continue;
    bytes += (String(key).length + String(value ?? '').length) * 2;
  }
  return bytes;
}

export function storageUsageBytes(storage) {
  const store = storage || (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
  if (!store) return 0;
  const entries = [];
  try {
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (key !== null && key !== undefined) entries.push([key, store.getItem(key)]);
      }
    } else if (typeof store === 'object') {
      for (const key of Object.keys(store)) {
        if (typeof store[key] === 'string') entries.push([key, store[key]]);
      }
    }
  } catch {
    return 0;
  }
  return storageUsageFromEntries(entries);
}

export function storageMeterInfo(usage, quota) {
  const used = Number.isFinite(Number(usage)) && Number(usage) > 0 ? Number(usage) : 0;
  const total = Number.isFinite(Number(quota)) && Number(quota) > 0 ? Number(quota) : 0;
  const pct = total ? Math.min(100, Math.round((used / total) * 1000) / 10) : 0;
  const label = total
    ? `Using ${formatBytes(used)} of about ${formatBytes(total)} available to this browser`
    : `Using ${formatBytes(used)} in this browser's local storage`;
  return { used, total, pct, label, widthPct: used > 0 && pct < 1 ? 1 : pct };
}
