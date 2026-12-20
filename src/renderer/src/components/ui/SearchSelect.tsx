import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent
} from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { cx } from '@renderer/lib/cx'

export interface ComboOption {
  key: string
  label: string
  hint?: string
  search?: string
  payload?: { name: string }
}

interface SearchSelectProps {
  value: ComboOption | null
  options: ComboOption[]
  onChange: (option: ComboOption | null) => void
  placeholder?: string
  id?: string
  ariaLabel?: string
  inputName?: string
  noResultsText?: string
  disabled?: boolean
  maxOptions?: number
  className?: string
}

export function SearchSelect({
  value,
  options,
  onChange,
  placeholder = 'Type to search…',
  id,
  ariaLabel,
  inputName,
  noResultsText = 'No matches found',
  disabled = false,
  maxOptions = 8,
  className
}: SearchSelectProps): React.JSX.Element {
  const autoId = useId()
  const inputId = id ?? autoId
  const listboxId = `${inputId}-listbox`
  const [query, setQuery] = useState(value?.label ?? '')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value) setQuery(value.label)
    else if (!open) setQuery('')
    // `open` is intentionally omitted: while the user is typing, the parent's
    // null value must not wipe the text in the input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle || (value && query === value.label)) {
      return options.slice(0, maxOptions)
    }
    return options
      .filter((option) => `${option.label} ${option.hint ?? ''} ${option.search ?? ''}`.toLowerCase().includes(needle))
      .slice(0, maxOptions)
  }, [maxOptions, options, query, value])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const select = (option: ComboOption): void => {
    onChange(option)
    setQuery(option.label)
    setOpen(false)
    setActiveIndex(0)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && open && filtered[activeIndex]) {
      event.preventDefault()
      select(filtered[activeIndex])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const selectedKey = value?.key ?? ''

  return (
    <div ref={rootRef} className={cx('combo', open && 'is-open', className)}>
      <Search size={15} className="combo-search-icon" aria-hidden="true" />
      <input
        id={inputId}
        name={inputName}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
        autoComplete="off"
        spellCheck={false}
        className="combo-input"
        placeholder={placeholder}
        value={query}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const next = event.target.value
          setQuery(next)
          setOpen(true)
          if (value && next !== value.label) onChange(null)
        }}
        onKeyDown={onKeyDown}
      />
      <ChevronDown size={15} className="combo-caret" aria-hidden="true" />
      {open ? (
        <div className="combo-list" id={listboxId} role="listbox" aria-label={ariaLabel ?? placeholder}>
          {filtered.length === 0 ? (
            <div className="combo-empty">{noResultsText}</div>
          ) : (
            filtered.map((option, index) => (
              <button
                key={option.key}
                id={`${listboxId}-${index}`}
                type="button"
                role="option"
                aria-selected={option.key === selectedKey}
                className={cx('combo-option', index === activeIndex && 'is-active', option.key === selectedKey && 'is-selected')}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(option)}
              >
                <span className="combo-option-copy">
                  <span className="combo-option-label">{option.label}</span>
                  {option.hint ? <span className="combo-option-hint">{option.hint}</span> : null}
                </span>
                {option.key === selectedKey ? <Check size={15} aria-hidden="true" /> : null}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
