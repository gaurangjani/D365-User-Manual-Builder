export const nowIso = (): string => new Date().toISOString();

export const formatLocalDateTime = (isoDate: string): string =>
  new Date(isoDate).toLocaleString();
