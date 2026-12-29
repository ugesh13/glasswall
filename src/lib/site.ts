/** Facts a person has to fill in before the site is shared widely. Until then the page shows the
 *  bracketed text, so nobody mistakes a gap for a real contact. Edit only this file. */
export const CONTACT = {
  name: "[name, to be confirmed by the team]",
  email: "[team email, to be filled in]",
  city: "[city, to be filled in]",
} as const;
export const isFilled = (value: string): boolean => !value.startsWith("[");
export const REPO_URL: string | null = null;
