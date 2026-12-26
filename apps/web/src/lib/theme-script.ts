import { CHRISTMAS_LAST_DAY, NEW_YEAR_LAST_DAY, SEASONS } from "@booksyde/theme";

/** localStorage key for the reader's light/dark choice. */
export const THEME_STORAGE_KEY = "booksyde-theme";

/**
 * Runs in <head> before the page paints so a saved choice never flashes the
 * wrong theme. Keep it tiny and dependency-free.
 */
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** sessionStorage key for a forced season while previewing (`?season=thanksgiving`, `christmas`, `newyear` or `off`). */
export const SEASON_STORAGE_KEY = "booksyde-season";

/**
 * Sets <html data-season="…"> to the season on the reader's own clock, before
 * first paint, so the seasonal touches (`thanksgiving:`, `christmas:` and
 * `newyear:` in globals.css) never flash in. The dates are seasonOn's in
 * @booksyde/theme, written out again here to stay tiny: change both together.
 * `?season=` with a season's name or `off` overrides the calendar for the rest
 * of the tab's visit; `?season=auto` goes back to it.
 */
export const seasonInitScript = `try{var s=new URLSearchParams(location.search).get("season"),k="${SEASON_STORAGE_KEY}",a=${JSON.stringify(SEASONS)};if(a.includes(s)||s==="off")sessionStorage.setItem(k,s);else if(s==="auto")sessionStorage.removeItem(k);s=sessionStorage.getItem(k);var d=new Date(),m=d.getMonth(),n=d.getDate();if(!a.includes(s))s=s==="off"?"":m===10?"thanksgiving":m===11?(n<=${CHRISTMAS_LAST_DAY}?"christmas":"newyear"):m===0&&n<=${NEW_YEAR_LAST_DAY}?"newyear":"";if(s)document.documentElement.dataset.season=s}catch(e){}`;
