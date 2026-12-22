/**
 * Credential numbers repeated across the site's copy, titles, and JSON-LD.
 *
 * MVP awards are announced each July. Bump MVP_YEARS only once a renewal is
 * confirmed — never derive it from the current date, or a rebuild between
 * January and July would claim an award that hasn't been granted yet.
 *
 * EXPERIENCE_YEARS counts from the start of Kevin's .NET career in 2006.
 *
 * AZURE_YEARS is a separate number (Azure went GA in 2010). Don't fold it into
 * MVP_YEARS or EXPERIENCE_YEARS.
 *
 * Astro can't interpolate into markdown frontmatter, so the MVP count in
 * src/content/docs/SignalR-Mastery.md has to be updated by hand.
 */
export const MVP_YEARS = 17;

export const EXPERIENCE_YEARS = 20;

export const AZURE_YEARS = 16;

/** "17-time Microsoft MVP" — by far the most repeated phrasing. */
export const MVP_TIME = `${MVP_YEARS}-time Microsoft MVP`;

/** Technology and Friends episode 931, linked from the homepage and Consulting page. */
export const INTERVIEW_URL = 'https://www.youtube.com/watch?v=sL9P_Uan96M';
