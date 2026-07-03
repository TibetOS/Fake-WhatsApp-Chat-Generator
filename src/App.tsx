import { useRef, useState, useCallback, useEffect } from "react"
import { toCanvas } from "html-to-image"
import type { Message, ChatConfig, ExportOptions } from "./types"
import { ChatPreview } from "./components/ChatPreview"
import { ControlPanel } from "./components/ControlPanel"

const STORAGE_KEY = "fake-whatsapp-chat:v1"

const INITIAL_MESSAGES: Message[] = [
  {
    id: crypto.randomUUID(),
    text: "🔒 Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.",
    sender: "system",
    timestamp: "",
    status: "read",
    date: "Today",
  },
  {
    id: crypto.randomUUID(),
    text: "Hey! How are you? 😊",
    sender: "them",
    timestamp: "09:41",
    status: "read",
  },
  {
    id: crypto.randomUUID(),
    text: "I'm great, thanks! How about you?",
    sender: "me",
    timestamp: "09:42",
    status: "read",
  },
  {
    id: crypto.randomUUID(),
    text: "Doing well! Want to grab lunch today?",
    sender: "them",
    timestamp: "09:43",
    status: "read",
  },
  {
    id: crypto.randomUUID(),
    text: "Sure! Where do you want to go?",
    sender: "me",
    timestamp: "09:44",
    status: "read",
  },
  {
    id: crypto.randomUUID(),
    text: "How about that new place downtown? I heard they have amazing pasta 🍝",
    sender: "them",
    timestamp: "09:45",
    status: "read",
  },
  {
    id: crypto.randomUUID(),
    text: "Sounds perfect! Let's meet at 12:30",
    sender: "me",
    timestamp: "09:46",
    status: "delivered",
  },
]

const INITIAL_CONFIG: ChatConfig = {
  contactName: "Sarah",
  contactStatus: "online",
  darkMode: false,
  phoneType: "android",
  statusBarTime: "9:41",
  batteryLevel: 100,
  showTyping: false,
  showWatermark: true,
}

// Restore a previous session from localStorage; null when absent/corrupt.
function loadSaved(): { messages: Message[]; config: ChatConfig } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as { messages?: unknown }).messages) ||
      typeof (parsed as { config?: unknown }).config !== "object"
    ) {
      return null
    }
    const saved = parsed as { messages: Message[]; config: ChatConfig }
    return {
      messages: saved.messages.filter(
        (m) =>
          m &&
          typeof m.id === "string" &&
          typeof m.text === "string" &&
          (m.sender === "me" || m.sender === "them" || m.sender === "system"),
      ),
      // Merge over defaults so configs saved before newer fields existed
      // still load with sensible values.
      config: { ...INITIAL_CONFIG, ...saved.config },
    }
  } catch {
    return null
  }
}

function App() {
  const [messages, setMessages] = useState<Message[]>(
    () => loadSaved()?.messages ?? INITIAL_MESSAGES,
  )
  const [config, setConfig] = useState<ChatConfig>(
    () => loadSaved()?.config ?? INITIAL_CONFIG,
  )
  const phoneRef = useRef<HTMLDivElement>(null)

  // Autosave, debounced: serializing chats with embedded images on every
  // keystroke (contact name, battery slider…) would jank the UI. Failing to
  // save must never break the editor.
  useEffect(() => {
    // Pristine state (first visit or just reset) keeps storage empty, so
    // future versions of the demo conversation aren't shadowed by a saved
    // copy of the old one.
    if (messages === INITIAL_MESSAGES && config === INITIAL_CONFIG) {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // Ignore storage failures.
      }
      return
    }

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, config }))
      } catch (err) {
        console.warn("Autosave failed (storage quota?):", err)
      }
    }, 1000)
    return () => clearTimeout(timer)
  }, [messages, config])

  const handleReset = useCallback(() => {
    if (!confirm("Reset the chat to the demo conversation?")) return
    // The autosave effect sees the pristine references and clears storage.
    setMessages(INITIAL_MESSAGES)
    setConfig(INITIAL_CONFIG)
  }, [])

  const handleBulkAdd = useCallback(
    (msgs: Omit<Message, "id">[], replace: boolean) => {
      setMessages((prev) => {
        const withIds = msgs.map((m) => ({ ...m, id: crypto.randomUUID() }))
        return replace ? withIds : [...prev, ...withIds]
      })
    },
    [],
  )

  const handleAddMessage = useCallback(
    (msg: Omit<Message, "id">) => {
      setMessages((prev) => [...prev, { ...msg, id: crypto.randomUUID() }])
    },
    [],
  )

  const handleUpdateMessage = useCallback(
    (id: string, updates: Omit<Message, "id">) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...updates, id } : m)),
      )
    },
    [],
  )

  const handleDeleteMessage = useCallback((id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id))
  }, [])

  const handleMoveMessage = useCallback(
    (id: string, direction: "up" | "down") => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === id)
        if (idx === -1) return prev
        const newIdx = direction === "up" ? idx - 1 : idx + 1
        if (newIdx < 0 || newIdx >= prev.length) return prev
        const next = [...prev]
        ;[next[idx], next[newIdx]] = [next[newIdx], next[idx]]
        return next
      })
    },
    [],
  )

  const handleExport = useCallback(
    async ({ mode, format, scale }: ExportOptions) => {
      if (!phoneRef.current) return
      try {
        const canvas = await toCanvas(phoneRef.current, {
          pixelRatio: scale,
          cacheBust: true,
        })

        if (mode === "copy") {
          // Clipboard API needs a secure context (HTTPS) and a modern browser.
          if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
            throw new Error(
              "Copying images requires a modern browser and HTTPS.",
            )
          }
          // Clipboard images are PNG-only across browsers.
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, "image/png"),
          )
          if (!blob) throw new Error("Could not create image blob")
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ])
          return
        }

        const mime =
          format === "png"
            ? "image/png"
            : format === "jpeg"
              ? "image/jpeg"
              : "image/webp"
        const link = document.createElement("a")
        link.download = `whatsapp-chat.${format === "jpeg" ? "jpg" : format}`
        link.href = canvas.toDataURL(mime, 0.95)
        // Firefox ignores clicks on anchors that aren't in the document.
        document.body.appendChild(link)
        link.click()
        link.remove()
      } catch (err) {
        console.error("Export failed:", err)
        alert(
          err instanceof Error && err.message
            ? err.message
            : "Export failed. Please try again.",
        )
      }
    },
    [],
  )

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Fake WhatsApp Chat Generator
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Create realistic WhatsApp conversations
        </p>
      </div>

      {/* Main layout */}
      <div className="flex flex-col lg:flex-row items-start justify-center gap-6 max-w-5xl mx-auto">
        {/* Phone preview */}
        <div className="flex justify-center w-full lg:w-auto flex-shrink-0 lg:sticky lg:top-6">
          <ChatPreview ref={phoneRef} messages={messages} config={config} />
        </div>

        {/* Control panel */}
        <div className="w-full lg:w-auto flex justify-center">
          <ControlPanel
            messages={messages}
            config={config}
            onAddMessage={handleAddMessage}
            onUpdateMessage={handleUpdateMessage}
            onDeleteMessage={handleDeleteMessage}
            onMoveMessage={handleMoveMessage}
            onUpdateConfig={setConfig}
            onExport={handleExport}
            onReset={handleReset}
            onBulkAdd={handleBulkAdd}
          />
        </div>
      </div>

      {/* Responsible-use disclaimer */}
      <p className="text-center text-xs text-gray-500 mt-8 max-w-xl mx-auto">
        For mockups, demos, and entertainment only. Do not use generated
        screenshots to deceive, defraud, impersonate, or harm anyone.
        Everything you create stays in your browser — nothing is uploaded.
      </p>
    </div>
  )
}

export { App }
