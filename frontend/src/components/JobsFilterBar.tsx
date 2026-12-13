import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Check, ChevronDown, Eye, FilterX, Search, SlidersHorizontal } from 'lucide-react'
import ChoiceMenu from './ChoiceMenu'
import { useMediaQuery } from '../lib/useMediaQuery'

export type JobFilters = {
  search: string
  verdict: string
  pipeline: string
  sort: string
  openedOnly: boolean
}

type JobsFilterBarProps = {
  filters: JobFilters
  onChange: (filters: JobFilters) => void
  onClear: () => void
}

export type Option = {
  value: string
  label: string
}

type FilterChipProps = {
  label: string
  ariaLabel: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}

const verdictOptions: Option[] = [
  { value: '', label: 'All' },
  { value: 'apply', label: 'Apply' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'skip', label: 'Skip' },
]

const pipelineOptions: Option[] = [
  { value: '', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'filtered_out', label: 'Filtered out' },
  { value: 'scored', label: 'Scored' },
  { value: 'error', label: 'Error' },
]

const sortOptions: Option[] = [
  { value: '', label: 'Default' },
  { value: 'score_desc', label: 'Score high to low' },
]

const menuTriggerClass =
  'inline-flex h-10 w-full items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const greenTriggerClass =
  'inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent-600 px-3 text-white transition-colors duration-150 hover:bg-accent-700'

export function FilterChip({ label, ariaLabel, value, options, onChange, green = false }: FilterChipProps & { green?: boolean }) {
  const selected = options.find((option) => option.value === value) ?? options[0]

  return (
    <ChoiceMenu
      options={options}
      value={value}
      menuLabel={ariaLabel}
      triggerLabel={`${ariaLabel}: ${selected.label}`}
      align="left"
      triggerClassName={green ? greenTriggerClass : 'control-outline flex h-10 items-center gap-1.5 rounded-lg px-3'}
      triggerContent={(open) => (
        <>
          <span className="whitespace-nowrap text-[13px]">{label}</span>
          <span className="flex items-center gap-1 whitespace-nowrap text-sm font-medium">
            {selected.label}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            />
          </span>
        </>
      )}
      onSelect={onChange}
    />
  )
}

type NarrowFilterMenuProps = {
  name: string
  value: string
  options: Option[]
  onChange: (value: string) => void
  green?: boolean
}

function NarrowFilterMenu({ name, value, options, onChange, green = false }: NarrowFilterMenuProps) {
  const current = options.find((option) => option.value === value)?.label ?? options[0].label
  return (
    <ChoiceMenu
      options={options}
      value={value}
      menuLabel={`${name} filter`}
      triggerLabel={`${name}: ${current}`}
      triggerClassName={`${menuTriggerClass} ${green ? 'bg-accent-600 text-white hover:bg-accent-700' : value !== '' ? 'bg-control-green text-white' : 'control-outline'}`}
      triggerContent={() => (
        <>
          <span>{name}:</span>
          {current}
          <ChevronDown size={14} aria-hidden="true" className="ml-auto" />
        </>
      )}
      onSelect={onChange}
    />
  )
}

export default function JobsFilterBar({ filters, onChange, onClear }: JobsFilterBarProps) {
  const narrow = !useMediaQuery('(min-width: 768px)')
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const isDirty =
    filters.search !== '' ||
    filters.verdict !== '' ||
    filters.pipeline !== '' ||
    filters.sort !== '' ||
    filters.openedOnly

  const activeCount =
    (filters.verdict !== '' ? 1 : 0) +
    (filters.pipeline !== '' ? 1 : 0) +
    (filters.openedOnly ? 1 : 0)

  useEffect(() => {
    if (!narrow || !open) return
    function handlePointer(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    return () => document.removeEventListener('pointerdown', handlePointer)
  }, [narrow, open])

  function close() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    if (panelRef.current?.querySelector('[role="menu"]')) return
    event.preventDefault()
    close()
  }

  if (narrow) {
    return (
      <div
        ref={rootRef}
        className={`relative rounded-card border border-line bg-surface p-3 shadow-card ${open ? 'z-30' : ''}`}
      >
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.search}
              onChange={(event) => onChange({ ...filters, search: event.target.value })}
              placeholder="Search title or company"
              aria-label="Search jobs"
              className="h-10 w-full rounded-lg bg-sunken pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle"
            />
          </div>
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="control-outline inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>
        </div>

        {open && (
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Job filters"
            onKeyDown={handleKeyDown}
            className="absolute right-3 top-full z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface-solid p-3 shadow-card"
          >
            <div className="space-y-2">
              <NarrowFilterMenu
                name="Verdict"
                value={filters.verdict}
                options={verdictOptions}
                green
                onChange={(value) => onChange({ ...filters, verdict: value })}
              />
              <NarrowFilterMenu
                name="Pipeline"
                value={filters.pipeline}
                options={pipelineOptions}
                onChange={(value) => onChange({ ...filters, pipeline: value })}
              />
              <NarrowFilterMenu
                name="Sort"
                value={filters.sort}
                options={sortOptions}
                onChange={(value) => onChange({ ...filters, sort: value })}
              />
              <button
                type="button"
                aria-pressed={filters.openedOnly}
                onClick={() => onChange({ ...filters, openedOnly: !filters.openedOnly })}
                className="inline-flex h-10 w-full items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent-600 px-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-700"
              >
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                Opened, not applied
                {filters.openedOnly && <Check size={16} strokeWidth={1.75} aria-hidden="true" className="ml-auto" />}
              </button>
            </div>
            {isDirty && (
              <button
                type="button"
                onClick={onClear}
                className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-soft"
              >
                <FilterX size={16} strokeWidth={1.75} aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-card border border-line bg-surface p-3 shadow-card min-[1280px]:flex-nowrap">
      <div className="relative min-w-[120px] flex-1">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Search title or company"
          aria-label="Search jobs"
          className="h-10 w-full rounded-lg bg-sunken pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle"
        />
      </div>

      <FilterChip
        label="Verdict"
        ariaLabel="Verdict"
        value={filters.verdict}
        options={verdictOptions}
        green
        onChange={(value) => onChange({ ...filters, verdict: value })}
      />

      <FilterChip
        label="Pipeline"
        ariaLabel="Pipeline status"
        value={filters.pipeline}
        options={pipelineOptions}
        onChange={(value) => onChange({ ...filters, pipeline: value })}
      />

      <FilterChip
        label="Sort"
        ariaLabel="Sort"
        value={filters.sort}
        options={sortOptions}
        onChange={(value) => onChange({ ...filters, sort: value })}
      />

      <button
        type="button"
        aria-pressed={filters.openedOnly}
        onClick={() => onChange({ ...filters, openedOnly: !filters.openedOnly })}
        className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent-600 px-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-700"
      >
        <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
        Opened, not applied
        {filters.openedOnly && <Check size={16} strokeWidth={1.75} aria-hidden="true" />}
      </button>

      {isDirty && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 text-sm font-medium text-accent-ink hover:underline"
        >
          <FilterX size={16} strokeWidth={1.75} aria-hidden="true" />
          Clear filters
        </button>
      )}
    </div>
  )
}
