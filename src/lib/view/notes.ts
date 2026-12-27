export type Check = { name: string; done: boolean };

/** The buyer's checklist as plain text. What was not checked is listed too, so the notes cannot mislead. */
export function notes(checks: Check[], at: Date): string {
  const names = (done: boolean) =>
    checks
      .filter((c) => c.done === done)
      .map((c) => c.name)
      .join(', ') || 'nothing';
  const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(at);
  return [`Controller check, ${date}`, `Checked: ${names(true)}`, `Not checked: ${names(false)}`].join('\n');
}
