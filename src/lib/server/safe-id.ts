/** Ids become file names and Blob paths, so only plain ones are let through ("../x" is simply not found). */
export const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
