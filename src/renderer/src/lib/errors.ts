export function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Something went wrong.'
  return raw
    .replace(/^Error invoking remote method '[^']+':\s*/i, '')
    .replace(/^(?:[A-Za-z_$][\w$]*Error):\s*/i, '')
    .split('\n')[0]
    .trim()
}
