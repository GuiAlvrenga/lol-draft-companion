import { Hammer } from 'lucide-react'

export function PlaceholderScreen({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid h-full place-items-center p-8">
      <div className="max-w-md rounded-xl border border-border bg-surface p-8 text-center">
        <Hammer className="mx-auto mb-4 text-gold" size={28} strokeWidth={1.5} />
        <h2 className="mb-2 text-lg font-semibold">{title}</h2>
        <p className="text-sm leading-relaxed text-muted">{text}</p>
      </div>
    </div>
  )
}
