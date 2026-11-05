/** "PENDING_PAYMENT" -> "Pending payment". For messages and labels built on the server. */
export function humanize(value: string): string {
  const spaced = value.toLowerCase().replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
