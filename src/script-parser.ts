import type { Message } from "./types"

// A parsed line of dialogue, ready to become a Message (id assigned later).
export type ParsedMessage = Omit<Message, "id">

const LINE_RE = /^([^:\n]{1,30}):\s?(.*)$/

// Speakers that map to the sent ("me") side, case-insensitively.
const ME_ALIASES = new Set(["me", "you", "i"])

function formatTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function parseStartTime(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!match) return 10 * 60 + 30
  return Number(match[1]) * 60 + Number(match[2])
}

/**
 * Parse a pasted dialogue script into messages.
 *
 * Format: one `Speaker: text` per line. Speakers named "Me"/"You"/"I"
 * (any case) become sent messages; anyone else becomes the contact.
 * Lines without a `Speaker:` prefix continue the previous message on a
 * new line. Timestamps start at `startTime` and advance one minute per
 * message.
 */
export function parseScript(
  script: string,
  startTime = "10:30",
): ParsedMessage[] {
  const messages: ParsedMessage[] = []
  let minutes = parseStartTime(startTime)

  for (const rawLine of script.split("\n")) {
    const line = rawLine.trim()
    if (!line) continue

    const match = LINE_RE.exec(line)
    if (match) {
      const text = match[2].trim()
      // A speaker prefix with no content ("Sarah: ") is noise — skip it
      // rather than gluing the literal line onto the previous message.
      if (!text) continue
      const speaker = match[1].trim()
      const sender = ME_ALIASES.has(speaker.toLowerCase()) ? "me" : "them"
      messages.push({
        text,
        sender,
        timestamp: formatTime(minutes),
        status: "read",
      })
      minutes += 1
    } else if (messages.length > 0) {
      // Continuation of the previous message.
      messages[messages.length - 1].text += `\n${line}`
    } else {
      // Leading line without a speaker: treat as the contact talking.
      messages.push({
        text: line,
        sender: "them",
        timestamp: formatTime(minutes),
        status: "read",
      })
      minutes += 1
    }
  }

  return messages
}
