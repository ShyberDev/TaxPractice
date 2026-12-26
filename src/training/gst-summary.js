// Pure GST dashboard summary helper. No store, DOM or persistence imports.

const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const str = (v) => (typeof v === 'string' ? v : '');

function recordStatus(list, gstin, period, field = 'fp') {
  if (!gstin) return { status: 'Not started', arn: '', record: null };
  const rec = list.find((r) => r.gstin === gstin && String(r[field] || '') === String(period || ''));
  if (!rec) return { status: 'Not started', arn: '', record: null };
  const status = /^filed$/i.test(String(rec.status || '')) ? 'Filed' : 'Draft';
  return { status, arn: str(rec.arn), record: rec };
}

export function gstDashboardSummary(stateLike, periodOverride = '') {
  const s = plain(stateLike);
  const training = plain(s.training);
  const apps = arr(training.gstApplications);
  const approvedApps = apps.filter((a) => a.gstin && /^approved$/i.test(String(a.status || '')) && !a.cancelled);
  const pendingApps = apps.filter((a) => /^pending$/i.test(String(a.status || '')) && !a.cancelled);
  const companyGstin = str(plain(s.company).gstin);
  const gstin = companyGstin || (approvedApps.length ? str(approvedApps[approvedApps.length - 1].gstin) : '');
  const returns = plain(training.gstReturns);
  const g1 = arr(returns.gstr1);
  const g3b = arr(returns.gstr3b);
  const g9 = arr(returns.gstr9);

  // Latest filing period used for this GSTIN, or the practice default.
  const periods = [...g1, ...g3b]
    .filter((r) => !gstin || r.gstin === gstin)
    .map((r) => str(r.fp))
    .filter((x) => /^\d{6}$/.test(x))
    .sort();
  const period = periodOverride || (periods.length ? periods[periods.length - 1] : '2026-11');

  const g1Status = recordStatus(g1, gstin, period);
  const g3Status = recordStatus(g3b, gstin, period);
  const fy = Number(period.slice(2, 6)) || 2026;
  const fyStart = Number(period.slice(0, 2)) >= 4 ? fy : fy - 1;
  const g9Rec = gstin ? g9.find((r) => r.gstin === gstin && Number(r.fy) === fyStart) : null;
  const g9Status = g9Rec
    ? { status: /^filed$/i.test(String(g9Rec.status || 'Filed')) ? 'Filed' : 'Draft', arn: str(g9Rec.arn), record: g9Rec }
    : { status: 'Not started', arn: '', record: null };

  const recentReturns = [
    ...g1.filter((r) => !gstin || r.gstin === gstin).map((r) => ({ type: 'GSTR-1', fp: str(r.fp), status: 'Filed', arn: str(r.arn), filedOn: str(r.filedOn) })),
    ...g3b.filter((r) => !gstin || r.gstin === gstin).map((r) => ({ type: 'GSTR-3B', fp: str(r.fp), status: 'Filed', arn: str(r.arn), filedOn: str(r.filedOn) })),
    ...g9.filter((r) => !gstin || r.gstin === gstin).map((r) => ({ type: 'GSTR-9', fp: '', fy: r.fy, status: 'Filed', arn: str(r.arn), filedOn: str(r.filedOn) })),
  ].sort((a, b) => String(b.filedOn || '').localeCompare(String(a.filedOn || '')));

  return {
    gstin,
    approved: Boolean(gstin),
    pendingApps: pendingApps.map((a) => ({
      id: str(a.id), tradeName: str(a.tradeName || a.legalName), status: str(a.status),
      approvalDueAt: Number(a.approvalDueAt) || 0, trn: str(a.trn),
    })),
    returnStatuses: { gstr1: g1Status, gstr3b: g3Status, gstr9: g9Status },
    period,
    fy: fyStart,
    recentReturns,
    recentApplications: apps.slice().reverse().slice(0, 5).map((a) => ({
      id: str(a.id), tradeName: str(a.tradeName || a.legalName), status: str(a.status),
      gstin: str(a.gstin), arn: str(a.arn), trn: str(a.trn),
    })),
  };
}
