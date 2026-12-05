import SettingsBlock from './SettingsBlock'

const codeClass = 'rounded bg-sunken px-1.5 py-0.5 font-mono text-[13px] text-ink'

export default function BrowserExtensionCard() {
  const steps = [
    <>
      Open the extensions page of your browser: <code className={codeClass}>brave://extensions</code> or{' '}
      <code className={codeClass}>chrome://extensions</code>.
    </>,
    <>Turn on Developer mode (top right of that page).</>,
    <>
      Click Load unpacked and choose the <code className={codeClass}>extension</code> folder of this project.
    </>,
    <>Pin the extension from the puzzle-piece menu so its icon stays visible.</>,
    <>Open a job page and click the extension icon.</>,
  ]
  return (
    <SettingsBlock
      id="browser-extension"
      title="Browser extension"
      description="Save jobs from any job page with the Save Job extension. Setup is manual and takes about a minute."
    >
      <ol className="divide-y divide-line px-5">
        {steps.map((step, index) => (
          <li key={index} className="flex items-start gap-4 py-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-medium text-accent-soft-ink">
              {index + 1}
            </span>
            <p className="min-w-0 pt-0.5 text-sm leading-relaxed text-ink">{step}</p>
          </li>
        ))}
      </ol>
    </SettingsBlock>
  )
}
