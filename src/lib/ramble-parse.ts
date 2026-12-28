// Lightweight natural-language slot parser for ramble transcripts.
// Browser-safe — no server imports.

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = [
  "january","february","march","april","may","june",
  "july","august","september","october","november","december",
];

function pad(n: number) { return String(n).padStart(2, "0"); }
function toISO(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDate(text: string, base = new Date()): string | null {
  const t = text.toLowerCase();

  if (/\btoday\b/.test(t)) return toISO(base);
  if (/\btomorrow\b/.test(t)) {
    const d = new Date(base); d.setDate(d.getDate() + 1); return toISO(d);
  }
  if (/\bday after tomorrow\b/.test(t)) {
    const d = new Date(base); d.setDate(d.getDate() + 2); return toISO(d);
  }

  const inN = t.match(/\bin\s+(\d{1,2})\s+(day|week)s?\b/);
  if (inN) {
    const n = parseInt(inN[1], 10);
    const d = new Date(base);
    d.setDate(d.getDate() + (inN[2] === "week" ? n * 7 : n));
    return toISO(d);
  }

  // "next tuesday" / "this friday" / bare "monday"
  const dayMatch = t.match(/\b(next|this|on)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (dayMatch) {
    const qual = dayMatch[1] ?? "";
    const target = DAYS.indexOf(dayMatch[2]);
    const today = base.getDay();
    let delta = (target - today + 7) % 7;
    if (delta === 0) delta = 7;
    if (qual === "next" && delta < 7) delta += 7;
    const d = new Date(base); d.setDate(d.getDate() + delta);
    return toISO(d);
  }

  // "May 24" / "May 24th" / "24 May"
  const mDay = t.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?\b/
  );
  if (mDay) {
    const m = MONTHS.indexOf(mDay[1]);
    const day = parseInt(mDay[2], 10);
    const year = base.getFullYear();
    const d = new Date(year, m, day);
    if (d < base) d.setFullYear(year + 1);
    return toISO(d);
  }
  const dMonth = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/);
  if (dMonth) {
    const m = MONTHS.indexOf(dMonth[2]);
    const day = parseInt(dMonth[1], 10);
    const year = base.getFullYear();
    const d = new Date(year, m, day);
    if (d < base) d.setFullYear(year + 1);
    return toISO(d);
  }

  return null;
}

export function parseTimeSlot(text: string): "morning" | "afternoon" | "evening" | null {
  const t = text.toLowerCase();
  if (/\b(morning|early|am\b|breakfast)\b/.test(t)) return "morning";
  if (/\b(afternoon|midday|noon|lunch)\b/.test(t)) return "afternoon";
  if (/\b(evening|night|pm\b|tonight|dinner)\b/.test(t)) return "evening";
  return null;
}

export function parseSpecialty(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(cardio|heart|bp|blood pressure)\b/.test(t)) return "cardiology";
  if (/\b(endocrin|diabetes|sugar|insulin|thyroid)\b/.test(t)) return "endocrinology";
  if (/\b(ortho|knee|shoulder|hip|bone|joint)\b/.test(t)) return "orthopaedics";
  if (/\b(physio|physical therapy|rehab)\b/.test(t)) return "physiotherapy";
  if (/\b(gp|general|family doctor|primary)\b/.test(t)) return "general_practice";
  return null;
}

export type RambleSlots = {
  date?: string;
  slot?: "morning" | "afternoon" | "evening";
  specialty?: string;
  reason?: string;
};

export function extractSlots(text: string): RambleSlots {
  const out: RambleSlots = {};
  const date = parseDate(text); if (date) out.date = date;
  const slot = parseTimeSlot(text); if (slot) out.slot = slot;
  const sp = parseSpecialty(text); if (sp) out.specialty = sp;
  out.reason = text.length < 200 ? text : text.slice(0, 200);
  return out;
}
