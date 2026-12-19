export function seaWindowCommand(message: string, open: boolean) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?/, '');
  if (open && /^(?:close (?:the |this )?(?:window|portal)|go back)$/.test(q)) return 'close';
  if (open && /^(?:go (?:in|inside|through)|enter(?: (?:kraken mare|the (?:window|portal)))?)$/.test(q))
    return 'enter';
  if (
    /^(?:open|show me) (?:a |the )?(?:window|portal) (?:to|into|on) (?:kraken mare|titan)$/.test(q) ||
    /^(?:preview (?:kraken mare|titan)|open (?:the )?(?:kraken mare|titan) (?:window|portal))$/.test(q)
  )
    return 'preview';
}
