export type MessageStatus = "sent" | "delivered" | "read"

export type MessageSender = "me" | "them" | "system"

export type Message = {
  id: string
  text: string
  sender: MessageSender
  timestamp: string
  status: MessageStatus
  // Optional date-separator label (e.g. "Today", "Yesterday", "12 May 2024").
  // A divider is rendered whenever this differs from the previous message's.
  date?: string
  // Emoji reactions shown in a small pill at the bubble's bottom corner
  // (e.g. "👍" or "❤️😂").
  reactions?: string
  // id of the message this one quotes (WhatsApp-style reply).
  replyTo?: string
  // Optional image attachment (data URL, read locally — never uploaded),
  // rendered above the caption text.
  image?: string
  // Renders the bubble as a voice note (play button + static waveform) with
  // this duration label (e.g. "0:14"). Takes precedence over text and image.
  voiceDuration?: string
}

export type PhoneType = "iphone" | "android"

export type ChatConfig = {
  contactName: string
  contactStatus: string
  darkMode: boolean
  phoneType: PhoneType
  // Device status bar (kept deterministic so exports are reproducible)
  statusBarTime: string
  batteryLevel: number
  // Renders a typing-dots bubble at the end of the conversation.
  showTyping: boolean
  // Small "generated" watermark at the end of the chat (on by default as a
  // responsible-use guardrail; can be turned off).
  showWatermark: boolean
}

export type ExportFormat = "png" | "jpeg" | "webp"

export type ExportOptions = {
  mode: "download" | "copy"
  format: ExportFormat
  // Device-pixel multiplier for the rendered 375px-wide frame.
  scale: number
}
