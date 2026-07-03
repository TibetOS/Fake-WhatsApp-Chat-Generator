import { useRef, useState } from "react"
import type { ChangeEvent } from "react"
import type {
  Message,
  MessageSender,
  MessageStatus,
  ChatConfig,
  PhoneType,
  ExportFormat,
  ExportOptions,
} from "../types"
import { parseScript } from "../script-parser"

type ControlPanelProps = {
  messages: Message[]
  config: ChatConfig
  onAddMessage: (msg: Omit<Message, "id">) => void
  onUpdateMessage: (id: string, msg: Omit<Message, "id">) => void
  onDeleteMessage: (id: string) => void
  onMoveMessage: (id: string, direction: "up" | "down") => void
  onUpdateConfig: (config: ChatConfig) => void
  onExport: (options: ExportOptions) => void
  onReset: () => void
  onBulkAdd: (msgs: Omit<Message, "id">[], replace: boolean) => void
}

export function ControlPanel({
  messages,
  config,
  onAddMessage,
  onUpdateMessage,
  onDeleteMessage,
  onMoveMessage,
  onUpdateConfig,
  onExport,
  onReset,
  onBulkAdd,
}: ControlPanelProps) {
  const [text, setText] = useState("")
  const [sender, setSender] = useState<MessageSender>("them")
  const [timestamp, setTimestamp] = useState("10:30")
  const [status, setStatus] = useState<MessageStatus>("read")
  const [date, setDate] = useState("")
  const [reactions, setReactions] = useState("")
  const [replyTo, setReplyTo] = useState("")
  const [image, setImage] = useState("")
  const [voiceDuration, setVoiceDuration] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [exportFormat, setExportFormat] = useState<ExportFormat>("png")
  const [exportScale, setExportScale] = useState(2)
  const [script, setScript] = useState("")
  const [replaceOnBulk, setReplaceOnBulk] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isSystem = sender === "system"

  const handleBulkAdd = () => {
    // Start bulk timestamps from the compose form's Time field.
    const parsed = parseScript(script, timestamp)
    if (parsed.length === 0) return
    if (
      replaceOnBulk &&
      messages.length > 0 &&
      !confirm(`Replace the existing ${messages.length} messages?`)
    ) {
      return
    }
    onBulkAdd(parsed, replaceOnBulk)
    setScript("")
  }

  const clearImage = () => {
    setImage("")
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.")
      clearImage()
      return
    }
    // Huge data URLs in state make rendering and PNG export crawl.
    if (file.size > 5 * 1024 * 1024) {
      alert("Please choose an image smaller than 5MB.")
      clearImage()
      return
    }
    // Read locally into a data URL — nothing ever leaves the browser.
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") setImage(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = (e: { preventDefault(): void }) => {
    e.preventDefault()
    const hasImage = !isSystem && Boolean(image)
    const trimmedVoice = !isSystem ? voiceDuration.trim() : ""
    // Image-only and voice-note messages are fine; everything else needs text.
    if (!text.trim() && !hasImage && !trimmedVoice) return

    const trimmedDate = date.trim()
    const trimmedReactions = reactions.trim()
    const payload: Omit<Message, "id"> = {
      text,
      sender,
      // System notices carry no timestamp or read receipt. For regular
      // messages, fall back to a sensible default if the field was cleared
      // (e.g. after editing a system message, which has an empty time).
      timestamp: isSystem ? "" : timestamp.trim() || "10:30",
      status,
      // Explicitly undefined when cleared so edits drop stale values even if
      // the update handler ever switches to merge semantics.
      date: trimmedDate || undefined,
      // System notices carry no reactions, reply quote, or image.
      reactions: (!isSystem && trimmedReactions) || undefined,
      replyTo: (!isSystem && replyTo) || undefined,
      image: hasImage ? image : undefined,
      voiceDuration: trimmedVoice || undefined,
    }

    if (editingId) {
      onUpdateMessage(editingId, payload)
      setEditingId(null)
    } else {
      onAddMessage(payload)
    }
    setText("")
    setDate("")
    setReactions("")
    setReplyTo("")
    setVoiceDuration("")
    clearImage()
  }

  const handleEdit = (msg: Message) => {
    setEditingId(msg.id)
    setText(msg.text)
    setSender(msg.sender)
    setTimestamp(msg.timestamp)
    setStatus(msg.status)
    setDate(msg.date ?? "")
    setReactions(msg.reactions ?? "")
    setReplyTo(msg.replyTo ?? "")
    setImage(msg.image ?? "")
    setVoiceDuration(msg.voiceDuration ?? "")
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setText("")
    setDate("")
    setReactions("")
    setReplyTo("")
    setVoiceDuration("")
    clearImage()
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-md">
      {/* Export */}
      <div className="bg-white rounded-xl p-4 shadow-sm flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
          Export
        </h3>
        <div className="flex gap-3">
          <div className="flex-1">
            <label
              htmlFor="export-format"
              className="block text-sm text-gray-600 mb-1"
            >
              Format
            </label>
            <select
              id="export-format"
              aria-label="Export format"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069] bg-white"
            >
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
          </div>
          <div className="flex-1">
            <label
              htmlFor="export-scale"
              className="block text-sm text-gray-600 mb-1"
            >
              Scale
            </label>
            <select
              id="export-scale"
              aria-label="Export scale"
              value={exportScale}
              onChange={(e) => setExportScale(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069] bg-white"
            >
              <option value={1}>1× (375px)</option>
              <option value={2}>2× (750px)</option>
              <option value={3}>3× (1125px)</option>
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() =>
              onExport({
                mode: "download",
                format: exportFormat,
                scale: exportScale,
              })
            }
            className="flex-1 py-2.5 bg-[#008069] hover:bg-[#006b57] text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
          >
            Download {exportFormat.toUpperCase()}
          </button>
          <button
            onClick={() =>
              onExport({ mode: "copy", format: "png", scale: exportScale })
            }
            className="px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            title="Copy PNG to clipboard"
          >
            Copy
          </button>
        </div>
      </div>

      {/* Chat Settings */}
      <div className="bg-white rounded-xl p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Chat Settings
        </h3>
        <div className="flex flex-col gap-3">
          {/* Phone Type Toggle */}
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Phone Layout
            </label>
            <div className="flex gap-2">
              {(["iphone", "android"] as PhoneType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    onUpdateConfig({ ...config, phoneType: type })
                  }
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    config.phoneType === type
                      ? "bg-[#008069] text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {type === "iphone" ? "iPhone" : "Android"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Contact Name
            </label>
            <input
              type="text"
              value={config.contactName}
              onChange={(e) =>
                onUpdateConfig({ ...config, contactName: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Contact Status
            </label>
            <input
              type="text"
              value={config.contactStatus}
              onChange={(e) =>
                onUpdateConfig({ ...config, contactStatus: e.target.value })
              }
              placeholder="online, typing..., last seen today at 10:30"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm text-gray-600 mb-1">
                Status Bar Time
              </label>
              <input
                type="text"
                value={config.statusBarTime}
                onChange={(e) =>
                  onUpdateConfig({ ...config, statusBarTime: e.target.value })
                }
                placeholder="9:41"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm text-gray-600 mb-1">
                Battery ({config.batteryLevel}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={config.batteryLevel}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    batteryLevel: Number(e.target.value),
                  })
                }
                className="w-full h-9 accent-[#008069] cursor-pointer"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.darkMode}
              onChange={(e) =>
                onUpdateConfig({ ...config, darkMode: e.target.checked })
              }
              className="w-4 h-4 accent-[#008069]"
            />
            <span className="text-sm text-gray-700">Dark Mode</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showTyping}
              onChange={(e) =>
                onUpdateConfig({ ...config, showTyping: e.target.checked })
              }
              className="w-4 h-4 accent-[#008069]"
            />
            <span className="text-sm text-gray-700">
              Show typing indicator
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showWatermark}
              onChange={(e) =>
                onUpdateConfig({ ...config, showWatermark: e.target.checked })
              }
              className="w-4 h-4 accent-[#008069]"
            />
            <span className="text-sm text-gray-700">
              Watermark ("generated" label in the chat)
            </span>
          </label>
        </div>
      </div>

      {/* Add/Edit Message */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl p-4 shadow-sm"
      >
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          {editingId ? "Edit Message" : "Add Message"}
        </h3>
        <div className="flex flex-col gap-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type your message..."
            rows={3}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
          />

          {/* Sender toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSender("me")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                sender === "me"
                  ? "bg-[#d9fdd3] text-[#111b21] ring-2 ring-[#008069]"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Me (Sent)
            </button>
            <button
              type="button"
              onClick={() => setSender("them")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                sender === "them"
                  ? "bg-white text-[#111b21] ring-2 ring-[#008069] shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {config.contactName || "Contact"}
            </button>
            <button
              type="button"
              onClick={() => setSender("system")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                isSystem
                  ? "bg-[#e1f2fb] text-[#54656f] ring-2 ring-[#008069]"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              System
            </button>
          </div>

          {!isSystem && (
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Time</label>
                <input
                  type="time"
                  value={timestamp}
                  onChange={(e) => setTimestamp(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
                />
              </div>
              {sender === "me" && (
                <div className="flex-1">
                  <label className="block text-sm text-gray-600 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MessageStatus)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069] bg-white"
                  >
                    <option value="sent">Sent (✓)</option>
                    <option value="delivered">Delivered (✓✓)</option>
                    <option value="read">Read (✓✓ blue)</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {!isSystem && (
            <div className="flex gap-3">
              <div className="flex-1 min-w-0">
                <label className="block text-sm text-gray-600 mb-1">
                  Reply to{" "}
                  <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <select
                  aria-label="Reply to message"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069] bg-white"
                >
                  <option value="">None</option>
                  {messages
                    .filter(
                      (m) => m.sender !== "system" && m.id !== editingId,
                    )
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {(m.sender === "me"
                          ? "You"
                          : config.contactName || "Contact") +
                          ": " +
                          (m.text.length > 32
                            ? `${m.text.slice(0, 32)}…`
                            : m.text)}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-sm text-gray-600 mb-1">
                  Reactions{" "}
                  <span className="text-gray-400 font-normal">(emoji)</span>
                </label>
                <input
                  type="text"
                  value={reactions}
                  onChange={(e) => setReactions(e.target.value)}
                  placeholder="👍 ❤️ 😂"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
                />
              </div>
            </div>
          )}

          {!isSystem && (
            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Image{" "}
                <span className="text-gray-400 font-normal">
                  (optional, stays in your browser)
                </span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Attach image"
                onChange={handleImageChange}
                className="w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-gray-100 file:text-gray-700 file:text-sm file:cursor-pointer hover:file:bg-gray-200 cursor-pointer"
              />
              {image && (
                <div className="flex items-center gap-2 mt-2">
                  <img
                    src={image}
                    alt="preview"
                    className="w-12 h-12 rounded object-cover border border-gray-200"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="text-xs text-red-500 hover:underline cursor-pointer"
                  >
                    Remove image
                  </button>
                </div>
              )}
            </div>
          )}

          {!isSystem && (
            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Voice note duration{" "}
                <span className="text-gray-400 font-normal">
                  (optional — renders as a voice message)
                </span>
              </label>
              <input
                type="text"
                value={voiceDuration}
                onChange={(e) => setVoiceDuration(e.target.value)}
                placeholder="0:14"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
              />
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Date separator{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="e.g. Today, Yesterday, 12 May 2024"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
            />
            <p className="text-xs text-gray-400 mt-1">
              Shows a centered date pill above this message when it differs from
              the previous one.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-2.5 bg-[#008069] hover:bg-[#006b57] text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
            >
              {editingId ? "Save Changes" : "Add Message"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Bulk add from a script */}
      <div className="bg-white rounded-xl p-4 shadow-sm flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
          Bulk Add
        </h3>
        <textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder={"Me: Hey, are you coming?\nSarah: On my way! 🚗"}
          rows={4}
          aria-label="Dialogue script"
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none font-mono focus:outline-none focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
        />
        <p className="text-xs text-gray-400 -mt-1">
          One “Name: message” per line. “Me”, “You”, or “I” become sent
          messages; anyone else is the contact. Timestamps advance one minute
          per message.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBulkAdd}
            className="flex-1 py-2.5 bg-[#008069] hover:bg-[#006b57] text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
          >
            Add to chat
          </button>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceOnBulk}
              onChange={(e) => setReplaceOnBulk(e.target.checked)}
              className="w-4 h-4 accent-[#008069]"
            />
            <span className="text-sm text-gray-700">Replace existing</span>
          </label>
        </div>
      </div>

      {/* Messages List */}
      <div className="bg-white rounded-xl p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Messages ({messages.length})
        </h3>
        {messages.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">
            No messages yet. Add one above.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto">
            {messages.map((msg, i) => (
              <div
                key={msg.id}
                className={`flex items-center gap-2 p-2 rounded-lg text-sm ${
                  editingId === msg.id ? "bg-[#008069]/10" : "hover:bg-gray-50"
                }`}
              >
                {/* Sender indicator */}
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{
                    backgroundColor:
                      msg.sender === "me"
                        ? "#25d366"
                        : msg.sender === "system"
                          ? "#53bdeb"
                          : "#8696a0",
                  }}
                />
                {/* Message preview */}
                <div className="flex-1 min-w-0">
                  <p className="text-gray-800 truncate">
                    {msg.voiceDuration
                      ? `🎤 Voice message (${msg.voiceDuration})`
                      : msg.text || (msg.image ? "📷 Photo" : "")}
                  </p>
                  <p className="text-xs text-gray-400">
                    {msg.sender === "me"
                      ? "You"
                      : msg.sender === "system"
                        ? "System"
                        : config.contactName}
                    {msg.date ? ` · ${msg.date}` : ""}
                    {msg.timestamp ? ` · ${msg.timestamp}` : ""}
                  </p>
                </div>
                {/* Action buttons */}
                <div className="flex items-center gap-0.5 flex-shrink-0">
                  <button
                    onClick={() => onMoveMessage(msg.id, "up")}
                    disabled={i === 0}
                    className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    title="Move up"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => onMoveMessage(msg.id, "down")}
                    disabled={i === messages.length - 1}
                    className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    title="Move down"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleEdit(msg)}
                    className="p-1 text-gray-400 hover:text-blue-500 cursor-pointer"
                    title="Edit"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => onDeleteMessage(msg.id)}
                    className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
                    title="Delete"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reset (chat autosaves to this browser; this restores the demo) */}
      <button
        type="button"
        onClick={onReset}
        className="w-full py-2 text-sm text-gray-500 hover:text-red-500 transition-colors cursor-pointer"
      >
        Reset chat to demo conversation
      </button>
    </div>
  )
}
