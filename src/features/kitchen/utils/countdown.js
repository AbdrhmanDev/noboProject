// KDS Phase 2: the ticket timer counts DOWN from its station's target preparation time; past zero it
// counts up as "+mm:ss" and the ticket is late.

const pad = (value) => String(value).padStart(2, "0");

function clock(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function ticketCountdown(createdAtUtc, targetMinutes, now) {
  const created = new Date(createdAtUtc).getTime();
  const deadline = created + Math.max(1, Number(targetMinutes) || 15) * 60000;
  const remainingMs = deadline - now;
  const late = remainingMs < 0;
  const seconds = late ? Math.floor(-remainingMs / 1000) : Math.ceil(remainingMs / 1000);
  return { late, remainingMs, label: late ? `+${clock(Math.max(1, seconds))}` : clock(seconds) };
}

export const isTicketLate = (ticket, targetMinutes, now) => ticketCountdown(ticket.createdAtUtc, targetMinutes, now).late;
