import { type PrepTool } from "@lib/preparation/tools"

/** Numbered list of preparation tools; each item's id is a deep-link target. */
export default function ToolsList({ tools }: { tools: PrepTool[] }) {
  return (
    <ol className="divide-y divide-ink/20 border-y-rule border-ink">
      {tools.map((tool, i) => (
        <li
          key={tool.id}
          id={tool.id}
          className="grid scroll-mt-24 grid-cols-[2.5rem_1fr] gap-x-3 py-4 small:scroll-mt-32"
        >
          <span className="font-mono text-xs text-ink-muted">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="flex flex-col gap-1">
            <span className="display text-2xl">{tool.name}</span>
            <span className="label-eyebrow">{tool.gloss}</span>
            <p className="text-sm leading-relaxed text-ink-soft">{tool.purpose}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
