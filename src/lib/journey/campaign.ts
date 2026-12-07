export function publicAccessEnabled(settings: { public_access_enabled: boolean } | null | undefined) {
  return settings?.public_access_enabled === true;
}
