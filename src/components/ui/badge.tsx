import * as React from "react"
import { cn } from "@/lib/utils"

function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-ink/20 bg-surface px-3 py-1 font-body text-xs font-500 text-inkMuted uppercase tracking-widest",
        className
      )}
      {...props}
    />
  )
}

export { Badge }
