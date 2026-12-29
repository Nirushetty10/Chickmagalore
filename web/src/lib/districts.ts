import list from "./districts.json";

/** Districts with public pages. To add one: add it to districts.json and to the database, then restart. */
export const DISTRICTS = list;
export const districtName = (slug?: string) => list.find((d) => d.slug === slug)?.name;
/** "/stays" for the whole state, "/kodagu/stays" for one district. `section` is "" for the home page. */
export const districtPath = (slug: string, section = "") => `${slug ? `/${slug}` : ""}${section ? `/${section}` : ""}` || "/";
