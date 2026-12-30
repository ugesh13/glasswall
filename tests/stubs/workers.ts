/** Stands in for the Worker runtime. Tests put bindings in here when they need one. */
export const env: Record<string, unknown> = {};
/** Remembers the work that has to finish even when the visitor leaves. */
export const kept: Promise<unknown>[] = [];
export const waitUntil = (work: Promise<unknown>): void => { kept.push(work); };
