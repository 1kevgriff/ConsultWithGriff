import { TIMELINE_EVENTS } from './timeline';

// The timeline lists upcoming events too. A year-only date counts once that year is over.
const today = new Date().toISOString().slice(0, 10);
const pastSpeakingEvents = TIMELINE_EVENTS.filter(
  (e) => e.type === 'speaking' && (e.date.length === 4 ? `${e.date}-12-31` : e.date) < today
).length;

/** Past speaking events rounded down to the nearest ten, e.g. "180+". */
export const SPEAKING_COUNT = `${Math.floor(pastSpeakingEvents / 10) * 10}+`;
