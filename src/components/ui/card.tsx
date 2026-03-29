import * as React from "react"
import { cn } from "@/lib/utils"

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-ink/10 bg-surface p-6 transition-all duration-300 hover:border-ink/25 hover:shadow-lg hover:-translate-y-1",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      className={cn("font-display text-xl font-700 uppercase tracking-wide text-ink", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("text-sm text-inkMuted leading-relaxed font-body", className)}
      {...props}
    />
  )
}

export { Card, CardTitle, CardDescription }
