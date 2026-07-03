import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { App } from "./App"

// jsdom cannot rasterize DOM nodes; return a stub canvas so export flows
// can be exercised end-to-end.
vi.mock("html-to-image", () => ({
  toCanvas: vi.fn(async () => ({
    toDataURL: () => "data:image/png;base64,AAAA",
    toBlob: (cb: (b: Blob | null) => void) =>
      cb(new Blob(["x"], { type: "image/png" })),
  })),
}))

describe("App", () => {
  it("renders the app title", () => {
    render(<App />)
    expect(
      screen.getByText("Fake WhatsApp Chat Generator"),
    ).toBeInTheDocument()
  })

  it("renders sample messages", () => {
    render(<App />)
    expect(screen.getAllByText(/Hey! How are you/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Sounds perfect/).length).toBeGreaterThan(0)
  })

  it("switches between iPhone and Android layouts", () => {
    render(<App />)
    const iphoneBtns = screen.getAllByRole("button", { name: "iPhone" })
    const androidBtns = screen.getAllByRole("button", { name: "Android" })

    fireEvent.click(iphoneBtns[0])
    expect(screen.getByText("9:41")).toBeInTheDocument()
    expect(screen.getByText("Back")).toBeInTheDocument()

    fireEvent.click(androidBtns[0])
    expect(screen.queryByText("Back")).not.toBeInTheDocument()
  })

  it("adds a new message", () => {
    render(<App />)
    const textarea = screen.getAllByPlaceholderText("Type your message...")[0]
    const addBtns = screen.getAllByRole("button", { name: "Add Message" })

    fireEvent.change(textarea, { target: { value: "Test message 123" } })
    fireEvent.click(addBtns[0])

    expect(screen.getAllByText("Test message 123").length).toBeGreaterThan(0)
  })

  it("deletes a message", () => {
    render(<App />)
    const deleteButtons = screen.getAllByTitle("Delete")
    const initialCount = deleteButtons.length

    fireEvent.click(deleteButtons[0])

    expect(screen.getAllByTitle("Delete")).toHaveLength(initialCount - 1)
  })

  it("toggles dark mode", () => {
    render(<App />)
    const checkboxes = screen.getAllByRole("checkbox")
    const darkModeCheckbox = checkboxes[0]
    expect(darkModeCheckbox).not.toBeChecked()
    fireEvent.click(darkModeCheckbox)
    expect(darkModeCheckbox).toBeChecked()
  })
})

describe("device chrome (deterministic)", () => {
  it("renders a fixed default status-bar time instead of the live clock", () => {
    // Android is the default layout; the status bar must show the configured
    // default ("9:41"), not the current wall-clock time, so exports reproduce.
    render(<App />)
    expect(screen.getByText("9:41")).toBeInTheDocument()
  })

  it("updates the previewed status-bar time from the control input", () => {
    render(<App />)
    const timeInput = screen.getByPlaceholderText("9:41")

    fireEvent.change(timeInput, { target: { value: "3:30" } })

    expect(screen.getByText("3:30")).toBeInTheDocument()
    expect(screen.queryByText("9:41")).not.toBeInTheDocument()
  })

  it("updates the battery level from the slider", () => {
    render(<App />)
    const slider = screen.getByRole("slider")
    expect(slider).toHaveValue("100")

    fireEvent.change(slider, { target: { value: "42" } })

    expect(slider).toHaveValue("42")
    // Label reflects the level (text is split across nodes, so match loosely).
    expect(screen.getByText(/Battery \(42%\)/)).toBeInTheDocument()
  })
})

describe("date separators & system messages", () => {
  it("renders the default end-to-end encryption system notice", () => {
    render(<App />)
    expect(
      screen.getAllByText(/end-to-end encrypted/i).length,
    ).toBeGreaterThan(0)
  })

  it("renders a date separator pill from a message's date label", () => {
    render(<App />)
    // The seeded encryption notice carries date "Today", so a pill shows.
    expect(screen.getAllByText("Today").length).toBeGreaterThan(0)
  })

  it("hides time and status controls when composing a system message", () => {
    render(<App />)
    expect(screen.getByText("Time")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "System" }))

    expect(screen.queryByText("Time")).not.toBeInTheDocument()
    expect(screen.queryByText("Status")).not.toBeInTheDocument()
  })

  it("adds a system message that appears in the preview", () => {
    render(<App />)
    fireEvent.click(screen.getByRole("button", { name: "System" }))

    const textarea = screen.getByPlaceholderText("Type your message...")
    fireEvent.change(textarea, {
      target: { value: "Missed voice call" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    expect(screen.getAllByText("Missed voice call").length).toBeGreaterThan(0)
  })

  it("falls back to a default time when a system message is edited into a regular one", () => {
    render(<App />)
    // The first message is the seeded system encryption notice (empty time).
    fireEvent.click(screen.getAllByTitle("Edit")[0])
    fireEvent.click(screen.getByRole("button", { name: "Me (Sent)" }))
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    // It should render with the fallback time rather than an empty timestamp.
    expect(screen.getAllByText("10:30").length).toBeGreaterThan(0)
  })

  it("adds a date separator label via the compose form", () => {
    render(<App />)
    const dateInput = screen.getByPlaceholderText(
      "e.g. Today, Yesterday, 12 May 2024",
    )
    fireEvent.change(dateInput, { target: { value: "Yesterday" } })

    const textarea = screen.getByPlaceholderText("Type your message...")
    fireEvent.change(textarea, { target: { value: "A new day" } })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    expect(screen.getAllByText("Yesterday").length).toBeGreaterThan(0)
  })
})

describe("reactions & replies", () => {
  it("adds a message with emoji reactions that render on the bubble", () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("👍 ❤️ 😂"), {
      target: { value: "👍❤️" },
    })
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "React to this" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    expect(screen.getByText("👍❤️")).toBeInTheDocument()
  })

  it("adds a reply that renders the quoted message inside the bubble", () => {
    render(<App />)
    const replySelect = screen.getByLabelText("Reply to message")
    const options = replySelect.querySelectorAll("option")
    // options[0] is "None"; options[1] is the first quotable message.
    fireEvent.change(replySelect, { target: { value: options[1].value } })

    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "Replying!" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    // The quoted text now appears twice: original bubble + quote block.
    expect(screen.getAllByText(/Hey! How are you/).length).toBeGreaterThan(1)
    expect(screen.getAllByText("Replying!").length).toBeGreaterThan(0)
  })

  it("clearing reactions while editing removes the pill", () => {
    render(<App />)
    // Add a message with a reaction.
    fireEvent.change(screen.getByPlaceholderText("👍 ❤️ 😂"), {
      target: { value: "🔥" },
    })
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "Hot take" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))
    expect(screen.getByText("🔥")).toBeInTheDocument()

    // Edit it (last in the list), clear the reactions field, save.
    const editButtons = screen.getAllByTitle("Edit")
    fireEvent.click(editButtons[editButtons.length - 1])
    fireEvent.change(screen.getByPlaceholderText("👍 ❤️ 😂"), {
      target: { value: "" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(screen.queryByText("🔥")).not.toBeInTheDocument()
  })

  it("hides reply and reaction controls for system messages", () => {
    render(<App />)
    expect(screen.getByPlaceholderText("👍 ❤️ 😂")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "System" }))

    expect(screen.queryByPlaceholderText("👍 ❤️ 😂")).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText("Reply to message"),
    ).not.toBeInTheDocument()
  })
})

describe("media messages", () => {
  const attachImage = async () => {
    const file = new File(["fake-bytes"], "photo.png", { type: "image/png" })
    fireEvent.change(screen.getByLabelText("Attach image"), {
      target: { files: [file] },
    })
    // FileReader is async; wait for the preview thumbnail.
    await waitFor(() =>
      expect(screen.getByAltText("preview")).toBeInTheDocument(),
    )
  }

  it("attaches an image and renders it in the chat with a caption", async () => {
    render(<App />)
    await attachImage()

    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "Look at this!" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    expect(screen.getByAltText("attached image")).toBeInTheDocument()
    expect(screen.getAllByText("Look at this!").length).toBeGreaterThan(0)
  })

  it("allows image-only messages without a caption", async () => {
    render(<App />)
    await attachImage()

    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    expect(screen.getByAltText("attached image")).toBeInTheDocument()
    // The message list labels caption-less images as a photo.
    expect(screen.getByText("📷 Photo")).toBeInTheDocument()
  })

  it("removing the picked image restores text-only composing", async () => {
    render(<App />)
    await attachImage()

    fireEvent.click(screen.getByRole("button", { name: "Remove image" }))
    expect(screen.queryByAltText("preview")).not.toBeInTheDocument()

    // Submitting with no text and no image is a no-op.
    const before = screen.getAllByTitle("Delete").length
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))
    expect(screen.getAllByTitle("Delete")).toHaveLength(before)
  })

  it("rejects non-image files with a warning", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
    render(<App />)

    const file = new File(["nope"], "doc.pdf", { type: "application/pdf" })
    fireEvent.change(screen.getByLabelText("Attach image"), {
      target: { files: [file] },
    })

    expect(alertSpy).toHaveBeenCalled()
    expect(screen.queryByAltText("preview")).not.toBeInTheDocument()
    alertSpy.mockRestore()
  })

  it("hides the image control for system messages", () => {
    render(<App />)
    expect(screen.getByLabelText("Attach image")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "System" }))

    expect(screen.queryByLabelText("Attach image")).not.toBeInTheDocument()
  })
})

describe("export options", () => {
  it("downloads at the selected format and scale", async () => {
    const { toCanvas } = await import("html-to-image")
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})
    render(<App />)

    fireEvent.change(screen.getByLabelText("Export format"), {
      target: { value: "webp" },
    })
    fireEvent.change(screen.getByLabelText("Export scale"), {
      target: { value: "3" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Download WEBP" }))

    await waitFor(() => expect(clickSpy).toHaveBeenCalled())
    expect(toCanvas).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ pixelRatio: 3 }),
    )
    clickSpy.mockRestore()
  })

  it("copies a PNG to the clipboard", async () => {
    const write = vi.fn(async () => {})
    vi.stubGlobal("navigator", { ...navigator, clipboard: { write } })
    vi.stubGlobal(
      "ClipboardItem",
      class {
        items: Record<string, Blob>
        constructor(items: Record<string, Blob>) {
          this.items = items
        }
      },
    )
    try {
      render(<App />)

      fireEvent.click(screen.getByRole("button", { name: "Copy" }))

      await waitFor(() => expect(write).toHaveBeenCalled())
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe("autosave", () => {
  it("restores the chat after unmounting and remounting", () => {
    // Autosave is debounced; advance fake timers to flush the write.
    vi.useFakeTimers()
    try {
      const first = render(<App />)
      fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
        target: { value: "Persist me" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Add Message" }))
      expect(screen.getAllByText("Persist me").length).toBeGreaterThan(0)
      vi.advanceTimersByTime(1000)
      first.unmount()
    } finally {
      vi.useRealTimers()
    }

    render(<App />)
    expect(screen.getAllByText("Persist me").length).toBeGreaterThan(0)
  })

  it("reset restores the demo conversation", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "Ephemeral" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    fireEvent.click(
      screen.getByRole("button", { name: /reset chat to demo/i }),
    )

    expect(screen.queryByText("Ephemeral")).not.toBeInTheDocument()
    expect(screen.getAllByText(/Hey! How are you/).length).toBeGreaterThan(0)
    confirmSpy.mockRestore()
  })

  it("ignores corrupt saved data and falls back to the demo", () => {
    localStorage.setItem("fake-whatsapp-chat:v1", "{not json")
    render(<App />)
    expect(screen.getAllByText(/Hey! How are you/).length).toBeGreaterThan(0)
  })
})

describe("bulk add", () => {
  it("builds a thread from a pasted script", () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText("Dialogue script"), {
      target: { value: "Me: Bulk one\nSarah: Bulk two" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }))

    expect(screen.getAllByText("Bulk one").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Bulk two").length).toBeGreaterThan(0)
    // The textarea clears after a successful add.
    expect(screen.getByLabelText("Dialogue script")).toHaveValue("")
  })

  it("replace mode swaps out the existing conversation", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<App />)
    fireEvent.click(screen.getByRole("checkbox", { name: /replace existing/i }))
    fireEvent.change(screen.getByLabelText("Dialogue script"), {
      target: { value: "Me: Fresh start" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }))

    expect(screen.getAllByText("Fresh start").length).toBeGreaterThan(0)
    expect(screen.queryByText(/Hey! How are you/)).not.toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it("does nothing for an empty script", () => {
    render(<App />)
    const before = screen.getAllByTitle("Delete").length
    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }))
    expect(screen.getAllByTitle("Delete")).toHaveLength(before)
  })
})

describe("responsible use", () => {
  it("shows the watermark by default and allows turning it off", () => {
    render(<App />)
    expect(
      screen.getByText("Fake chat — generated for illustration"),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("checkbox", { name: /watermark/i }))

    expect(
      screen.queryByText("Fake chat — generated for illustration"),
    ).not.toBeInTheDocument()
  })

  it("shows the responsible-use disclaimer", () => {
    render(<App />)
    expect(
      screen.getByText(/mockups, demos, and entertainment only/i),
    ).toBeInTheDocument()
  })
})

describe("voice notes", () => {
  it("adds a voice note without text and renders duration in the bubble", () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("0:14"), {
      target: { value: "0:23" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    // Duration renders in the bubble, and the list labels it as a voice note.
    expect(screen.getByText("0:23")).toBeInTheDocument()
    expect(screen.getByText("🎤 Voice message (0:23)")).toBeInTheDocument()
  })

  it("hides the voice control for system messages", () => {
    render(<App />)
    expect(screen.getByPlaceholderText("0:14")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "System" }))

    expect(screen.queryByPlaceholderText("0:14")).not.toBeInTheDocument()
  })

  it("renders emoji-only messages large without a bubble", () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "😂🔥" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    const bubbles = screen.getAllByText("😂🔥")
    // The preview copy gets the enlarged font class.
    expect(
      bubbles.some((el) => el.className.includes("text-[38px]")),
    ).toBe(true)
  })

  it("renders flags, spaced emojis, and ZWJ sequences as big emoji", () => {
    render(<App />)
    const textarea = screen.getByPlaceholderText("Type your message...")
    const addBtn = screen.getByRole("button", { name: "Add Message" })

    // Flag (regional indicators) + space + emoji, and a triple family
    // ZWJ sequence (33 chars — over the old 32 cap) must both go large.
    for (const value of ["🇺🇸 🔥", "👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦"]) {
      fireEvent.change(textarea, { target: { value } })
      fireEvent.click(addBtn)
      const nodes = screen.getAllByText(value)
      expect(
        nodes.some((el) => el.className.includes("text-[38px]")),
      ).toBe(true)
    }
  })

  it("keeps normal styling for mixed emoji-and-text messages", () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "nice 😂" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    const bubbles = screen.getAllByText("nice 😂")
    expect(
      bubbles.every((el) => !el.className.includes("text-[38px]")),
    ).toBe(true)
  })

  it("toggles the typing indicator bubble", () => {
    render(<App />)
    expect(screen.queryByLabelText("typing indicator")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("checkbox", { name: /typing/i }))
    expect(screen.getByLabelText("typing indicator")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("checkbox", { name: /typing/i }))
    expect(screen.queryByLabelText("typing indicator")).not.toBeInTheDocument()
  })

  it("round-trips voice duration through the edit flow", () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText("0:14"), {
      target: { value: "1:05" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add Message" }))

    const editButtons = screen.getAllByTitle("Edit")
    fireEvent.click(editButtons[editButtons.length - 1])
    expect(screen.getByPlaceholderText("0:14")).toHaveValue("1:05")

    // Clearing the duration turns it back into a text message.
    fireEvent.change(screen.getByPlaceholderText("0:14"), {
      target: { value: "" },
    })
    fireEvent.change(screen.getByPlaceholderText("Type your message..."), {
      target: { value: "No longer a voice note" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(screen.queryByText("1:05")).not.toBeInTheDocument()
    expect(
      screen.getAllByText("No longer a voice note").length,
    ).toBeGreaterThan(0)
  })
})
