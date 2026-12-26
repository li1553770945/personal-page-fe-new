// Translate the containers used by the imported VuePress posts before remark runs.
export function normalizeVuePressContainers(markdown: string) {
  const result: string[] = []
  const stack: Array<"details" | "quote"> = []
  let prefix = ""
  let fence = ""
  const write = (line: string) => result.push(prefix + line)

  for (const line of markdown.split(/\r?\n/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (fence || marker) {
      if (!fence && marker) fence = marker[1]
      else if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = ""
      write(line)
      continue
    }

    if (/^:::\s*$/.test(line) && stack.length) {
      if (stack.pop() === "details") {
        write("")
        write("</details>")
      } else {
        prefix = prefix.slice(2)
      }
      write("")
      continue
    }

    const opening = line.match(/^:::\s*(details|tip|warning|danger|note)(?:\s+(.*))?$/)
    if (!opening) {
      write(line)
      continue
    }

    const [, type, label] = opening
    const title = label?.trim() || type.toUpperCase()
    write("")
    if (type === "details") {
      const text = title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      write(`<details><summary>${text}</summary>`)
      stack.push("details")
    } else {
      prefix += "> "
      write(`**${title}**`)
      stack.push("quote")
    }
    write("")
  }
  return result.join("\n")
}
