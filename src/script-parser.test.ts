import { describe, it, expect } from "vitest"
import { parseScript } from "./script-parser"

describe("parseScript", () => {
  it("parses speakers into senders, me/you/i aliases case-insensitively", () => {
    const msgs = parseScript(
      ["Me: hey", "Sarah: hi!", "YOU: what's up?", "i: nothing"].join("\n"),
    )
    expect(msgs.map((m) => m.sender)).toEqual(["me", "them", "me", "me"])
    expect(msgs[1].text).toBe("hi!")
  })

  it("advances timestamps one minute per message from the start time", () => {
    const msgs = parseScript("Me: a\nSarah: b\nMe: c", "09:58")
    expect(msgs.map((m) => m.timestamp)).toEqual(["09:58", "09:59", "10:00"])
  })

  it("wraps timestamps past midnight", () => {
    const msgs = parseScript("Me: a\nSarah: b", "23:59")
    expect(msgs.map((m) => m.timestamp)).toEqual(["23:59", "00:00"])
  })

  it("appends speakerless lines to the previous message", () => {
    const msgs = parseScript("Sarah: first line\nsecond line\nMe: reply")
    expect(msgs).toHaveLength(2)
    expect(msgs[0].text).toBe("first line\nsecond line")
    expect(msgs[1].text).toBe("reply")
  })

  it("treats a leading speakerless line as the contact", () => {
    const msgs = parseScript("just text")
    expect(msgs).toHaveLength(1)
    expect(msgs[0].sender).toBe("them")
  })

  it("ignores blank lines and falls back on a bad start time", () => {
    const msgs = parseScript("\nMe: a\n\n\nSarah: b\n", "nonsense")
    expect(msgs).toHaveLength(2)
    expect(msgs[0].timestamp).toBe("10:30")
  })

  it("ignores lines with a speaker prefix but no message content", () => {
    const msgs = parseScript("Me: hello\nSarah: \nMe: world")
    expect(msgs).toHaveLength(2)
    expect(msgs[0].text).toBe("hello")
    expect(msgs[1].text).toBe("world")
  })

  it("returns an empty list for empty input", () => {
    expect(parseScript("")).toEqual([])
    expect(parseScript("   \n  ")).toEqual([])
  })
})
