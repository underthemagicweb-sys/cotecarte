import { unstable_cache } from 'next/cache';
import { listDays, getSnapshot } from './store.js';
import { pickBaselineDay, approxBaseline, computeMovers } from './movers.js';

async function compute(lang) {
  const days = await listDays();
  const today = days[days.length - 1];
  if (!today) return { status: 'empty' };
  const prefix = `${lang}:`;
  const only = (snap) => Object.fromEntries(Object.entries(snap).filter(([k]) => k.startsWith(prefix)));
  const current = only(await getSnapshot(today));
  if (!Object.keys(current).length) return { status: 'empty' };

  const base = pickBaselineDay(days, today);
  let baseline, periodDays, approx = false;
  if (base) { baseline = only(await getSnapshot(base.day)); periodDays = base.age; }
  else { baseline = approxBaseline(current); periodDays = 7; approx = true; }
  return { status: 'ok', day: today, periodDays, approx, ...computeMovers(current, baseline) };
}

export const getMovers = unstable_cache(compute, ['movers-v1'], { revalidate: 3600 });
