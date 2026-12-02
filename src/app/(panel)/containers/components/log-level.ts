import { stripAnsi } from "@/components/ansi"

export type LogLevel = "error" | "warn"

// What a line says about itself, not which stream it went to: many programs
// (Go's log, Python's logging, nginx…) write every line to stderr, so stderr
// alone means nothing. Only clear markers count, never a bare lowercase
// "error" inside a sentence ("0 errors").
const keyed =
  /(?:^|[\s{,"'])"?(?:level|lvl|severity|log\.level)"?\s*[=:]\s*"?(\w+)/i
const errorWords =
  /\b(?:ERROR|ERR|FATAL|FATA|PANIC|CRITICAL|CRIT|EMERG|ALERT|SEVERE)\b/
const warnWords = /\b(?:WARN|WARNING|WRN)\b/
const errorTags = /\[(?:error|err|fatal|panic|crit|critical|emerg|alert)\]/i
const warnTags = /\[(?:warn|warning)\]/i
// glog/klog: E1202 09:45:06.123 / W1202 …
const glog = /^([EFW])\d{4} \d\d:\d\d:\d\d/
const crash =
  /^(?:panic:|fatal error:|Traceback \(most recent call last\)|Exception in thread|Unhandled exception)/

export function logLevel(text: string): LogLevel | null {
  const head = stripAnsi(text).slice(0, 300)
  const k = head.match(keyed)?.[1]?.toLowerCase()
  if (k) {
    if (/^(err|error|fatal|panic|crit|critical|emerg|alert|severe)/.test(k))
      return "error"
    if (/^warn/.test(k)) return "warn"
    return null
  }
  const g = head.match(glog)?.[1]
  if (g) return g === "W" ? "warn" : "error"
  if (crash.test(head) || errorWords.test(head) || errorTags.test(head))
    return "error"
  if (warnWords.test(head) || warnTags.test(head)) return "warn"
  return null
}

export type LogShow = "all" | "errors" | "warnings" | "stderr"

export function showsLine(
  show: LogShow,
  line: { stream?: string; level: LogLevel | null },
) {
  if (show === "errors") return line.level === "error"
  if (show === "warnings") return line.level === "warn"
  if (show === "stderr") return line.stream === "stderr"
  return true
}

export const levelClass = (level: LogLevel | null) =>
  level === "error"
    ? "text-destructive"
    : level === "warn"
      ? "text-warning"
      : undefined
