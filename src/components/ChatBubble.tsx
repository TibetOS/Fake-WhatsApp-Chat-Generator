import type { Message } from "../types"
import type { ChatTheme } from "../theme"
import { CheckMark } from "./CheckMark"

// Resolved data for the message this bubble quotes (WhatsApp reply).
export type QuoteInfo = {
  senderLabel: string
  text: string
}

type ChatBubbleProps = {
  message: Message
  theme: ChatTheme
  showTail: boolean
  quote?: QuoteInfo
}

// Fixed bar heights (px) so voice-note waveforms are identical on every
// render and export — no randomness.
const WAVEFORM_HEIGHTS = [
  4, 7, 10, 13, 9, 6, 11, 14, 8, 5, 9, 12, 15, 10, 6, 4, 8, 12, 9, 5, 7, 11,
  13, 8, 4, 6, 9, 7, 5, 3,
]

// WhatsApp renders short emoji-only messages large and without a bubble.
function isBigEmoji(text: string): boolean {
  const t = text.trim()
  // 64 leaves room for three ZWJ sequences (a family emoji is ~11 units).
  if (!t || t.length > 64) return false
  // Degrade to a normal bubble on engines without Intl.Segmenter.
  if (typeof Intl === "undefined" || !Intl.Segmenter) return false
  const clusters = [
    ...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t),
  ]
    .map((s) => s.segment)
    // Spaces/newlines between emojis don't disqualify ("😂 🔥").
    .filter((c) => !/^\s+$/.test(c))
  if (clusters.length === 0 || clusters.length > 3) return false
  // Regional indicators (flag pairs like 🇺🇸) lack Extended_Pictographic.
  return clusters.every((c) =>
    /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(c),
  )
}

export function ChatBubble({ message, theme, showTail, quote }: ChatBubbleProps) {
  const isSent = message.sender === "me"

  const bgColor = isSent
    ? theme.bubble.sentBackground
    : theme.bubble.receivedBackground

  const textColor = theme.bubble.text
  const timestampColor = theme.bubble.timestamp
  const hasReactions = Boolean(message.reactions?.trim())
  const isVoice = Boolean(message.voiceDuration?.trim())
  const emojiOnly =
    !isVoice && !message.image && !quote && isBigEmoji(message.text)

  return (
    <div
      className={`flex ${isSent ? "justify-end" : "justify-start"} px-[3%]`}
      // Leave room for the reaction pill overlapping the bubble's bottom edge.
      style={{ marginBottom: hasReactions ? "16px" : "2px" }}
    >
      <div
        className={`relative max-w-[65%] rounded-lg ${
          emojiOnly ? "" : "shadow-xs"
        }`}
        style={{
          backgroundColor: emojiOnly ? "transparent" : bgColor,
          padding: emojiOnly ? "2px 0" : "6px 7px 8px 9px",
          borderTopLeftRadius: !isSent && showTail ? 0 : undefined,
          borderTopRightRadius: isSent && showTail ? 0 : undefined,
        }}
      >
        {showTail && !emojiOnly && (
          <div
            className="absolute top-0"
            style={{
              [isSent ? "right" : "left"]: "-8px",
              width: 0,
              height: 0,
              borderTop: `6px solid ${bgColor}`,
              ...(isSent
                ? { borderRight: "8px solid transparent" }
                : { borderLeft: "8px solid transparent" }),
            }}
          />
        )}

        {quote && (
          <div
            className="rounded-md mb-1 px-2 py-1 overflow-hidden"
            style={{
              backgroundColor: theme.quote.background,
              borderLeft: `4px solid ${theme.quote.accent}`,
            }}
          >
            <p
              className="text-[12.5px] font-medium leading-tight"
              style={{ color: theme.quote.accent }}
            >
              {quote.senderLabel}
            </p>
            <p
              className="text-[13px] leading-snug truncate"
              style={{ color: theme.quote.text }}
            >
              {quote.text}
            </p>
          </div>
        )}

        {isVoice && (
          <div
            className="flex items-center gap-2 py-1"
            style={{ minWidth: "190px" }}
          >
            {/* Play button */}
            <svg width="24" height="24" viewBox="0 0 24 24" fill={textColor}>
              <path d="M8 5v14l11-7z" />
            </svg>
            {/* Static waveform — spreads to fill however wide the bubble gets */}
            <div
              className="flex items-center justify-between flex-1"
              style={{ height: "17px" }}
            >
              {WAVEFORM_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className="rounded-full flex-shrink-0"
                  style={{
                    width: "3px",
                    height: `${h}px`,
                    backgroundColor: textColor,
                    opacity: 0.4,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {!isVoice && message.image && (
          <img
            src={message.image}
            alt="attached image"
            className="rounded-md block"
            style={{
              maxWidth: "100%",
              maxHeight: "260px",
              objectFit: "cover",
              marginBottom: message.text ? "4px" : "2px",
            }}
          />
        )}

        {!isVoice && message.text && (
          <div className="relative">
            <span
              className={`whitespace-pre-wrap break-words ${
                emojiOnly
                  ? "text-[38px] leading-[44px]"
                  : "text-[14.2px] leading-[19px]"
              }`}
              style={{ color: textColor }}
            >
              {message.text}
            </span>
            {!emojiOnly && (
              <span
                className="inline-block align-middle"
                style={{ width: isSent ? "68px" : "46px" }}
              />
            )}
          </div>
        )}

        <div
          // With caption text the timestamp floats into the reserved spacer on
          // the last line. Without text the bubble has no in-flow content
          // after the image to contain the float, so it would overflow the
          // bubble's bottom — render it in-flow instead: right-justified, or
          // spread across the row for voice notes (duration left, time right).
          className={`flex items-center gap-[3px] relative ${
            !isVoice && !emojiOnly && message.text
              ? "float-right"
              : isVoice
                ? "justify-between"
                : "justify-end"
          }`}
          style={{
            marginTop: !isVoice && !emojiOnly && message.text ? "-10px" : "0px",
          }}
        >
          {isVoice && (
            <span
              className="text-[11px] leading-[15px]"
              style={{ color: timestampColor }}
            >
              {message.voiceDuration}
            </span>
          )}
          <div className="flex items-center gap-[3px]">
            <span
              className="text-[11px] leading-[15px]"
              style={{ color: timestampColor }}
            >
              {message.timestamp}
            </span>
            {isSent && (
              <CheckMark status={message.status} theme={theme} />
            )}
          </div>
        </div>

        {hasReactions && (
          <div
            className="absolute"
            style={{ bottom: "-14px", [isSent ? "right" : "left"]: "4px" }}
          >
            <span
              className="text-[12px] px-1.5 py-[1px] rounded-full shadow-xs inline-block whitespace-nowrap"
              style={{
                backgroundColor: theme.reaction.background,
                border: `1px solid ${theme.reaction.border}`,
              }}
            >
              {message.reactions}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
