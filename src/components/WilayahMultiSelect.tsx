import { useEffect, useId, useRef, useState } from "react";

type WilayahMultiSelectProps = {
  id: string;
  labelledBy?: string;
  options: string[];
  value: string[];
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onChange: (value: string[]) => void;
  onBlur?: () => void;
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={open ? "rotate-180 transition-transform" : "transition-transform"}
    >
      <path
        d="M5.5 7.5L10 12l4.5-4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WilayahMultiSelect({
  id,
  labelledBy,
  options,
  value,
  disabled,
  invalid,
  describedBy,
  onChange,
  onBlur,
}: WilayahMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const toggleOption = (option: string) => {
    if (disabled) return;
    if (value.includes(option)) {
      onChange(value.filter((item) => item !== option));
    } else {
      onChange([...value, option]);
    }
  };

  return (
    <div ref={wrapperRef} className="multiselect-wrapper">
      <div
        id={id}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={labelledBy}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-disabled={disabled || undefined}
        className={`multiselect-trigger ${invalid ? "input-error" : ""} ${disabled ? "is-disabled" : ""}`}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        onBlur={(event) => {
          if (!wrapperRef.current?.contains(event.relatedTarget as Node)) {
            onBlur?.();
          }
        }}
      >
        <div className="multiselect-chips">
          {value.length === 0 ? (
            <span className="multiselect-placeholder">Pilih wilayah kapal...</span>
          ) : (
            value.map((item) => (
              <span key={item} className="multiselect-chip">
                <span>{item}</span>
                {!disabled ? (
                  <button
                    type="button"
                    className="multiselect-chip-remove"
                    aria-label={`Hapus ${item}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleOption(item);
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </span>
            ))
          )}
        </div>
        <span className="multiselect-chevron" aria-hidden="true">
          <ChevronIcon open={open} />
        </span>
      </div>

      {open ? (
        <div id={listboxId} role="listbox" aria-multiselectable="true" className="multiselect-menu">
          {options.length === 0 ? (
            <p className="select-empty">
              Daftar wilayah provinsi untuk distributor ini belum tersedia pada master.
            </p>
          ) : (
            options.map((option) => {
              const selected = value.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`multiselect-option ${selected ? "is-selected" : ""}`}
                  onClick={() => toggleOption(option)}
                >
                  <span className="multiselect-checkbox" aria-hidden="true">
                    {selected ? "✓" : ""}
                  </span>
                  <span>{option}</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
