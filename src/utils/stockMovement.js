const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function indiaNow(instant = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(instant).map(({ type, value }) => [type, value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function isFutureMovement(date, time) {
  const now = indiaNow();
  return date > now.date || (date === now.date && time > now.time);
}

export function staffLabel(person, people, showPosition = false) {
  if (!people.some(other => other.id !== person.id && other.name === person.name)) {
    return showPosition && person.type ? person.name + ' (' + person.type + ')' : person.name;
  }
  return `${person.name} (${person.type} · ${person.id.slice(0, 8)})`;
}
