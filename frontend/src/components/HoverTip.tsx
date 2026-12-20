type HoverTipProps = {
  label: string
}

export default function HoverTip({ label }: HoverTipProps) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-full z-40 mt-2 hidden whitespace-nowrap rounded-lg bg-active px-2.5 py-1 text-[12px] font-medium text-active-ink opacity-0 transition-opacity duration-150 min-[1340px]:block group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  )
}
