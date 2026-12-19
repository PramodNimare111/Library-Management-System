import React, { useEffect, useMemo, useRef, useState } from "react";
import "./DashboardSelect.css";
import ExpandMoreIcon from "@material-ui/icons/ExpandMore";
import SearchIcon from "@material-ui/icons/Search";
import CheckIcon from "@material-ui/icons/Check";

/*
 * Accessible searchable select used across the dashboards.
 * Supports single and multiple selection without borrowing the Semantic UI
 * stylesheet from a CDN.
 */
function DashboardSelect({
  options,
  value,
  onChange,
  placeholder = "Select",
  search = false,
  multiple = false,
  id,
  ariaLabel,
  disabled = false,
}) {
  const safeOptions = useMemo(
    () => (Array.isArray(options) ? options.filter(Boolean) : []),
    [options]
  );
  const selectedValues = useMemo(() => {
    if (multiple) {
      if (Array.isArray(value)) return value.map(String);
      return value === undefined || value === null || value === ""
        ? []
        : [String(value)];
    }
    return value === undefined || value === null || value === ""
      ? []
      : [String(value)];
  }, [multiple, value]);

  const selectedOptions = useMemo(
    () =>
      safeOptions.filter((option) =>
        selectedValues.includes(String(option.value))
      ),
    [safeOptions, selectedValues]
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  const filteredOptions = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return safeOptions;
    return safeOptions.filter((option) =>
      String(option.text ?? "")
        .toLowerCase()
        .includes(term)
    );
  }, [safeOptions, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocumentMouseDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocumentMouseDown);
    return () => document.removeEventListener("mousedown", onDocumentMouseDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setQuery("");
    setActiveIndex(0);
    if (search) {
      const timer = setTimeout(() => {
        if (searchRef.current) searchRef.current.focus();
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open, search]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((previous) => !previous);
  };

  const selectOption = (option) => {
    if (!option) return;
    if (multiple) {
      const optionValue = String(option.value);
      const next = selectedValues.includes(optionValue)
        ? selectedValues.filter((item) => item !== optionValue)
        : [...selectedValues, optionValue];
      onChange(next);
      setQuery("");
    } else {
      onChange(String(option.value));
      setOpen(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) =>
        filteredOptions.length === 0
          ? 0
          : Math.min(index + 1, filteredOptions.length - 1)
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Enter" && filteredOptions[activeIndex]) {
      event.preventDefault();
      selectOption(filteredOptions[activeIndex]);
    }
  };

  const hasSelection = selectedOptions.length > 0;

  return (
    <div
      className={`lms-select ${open ? "is-open" : ""} ${
        disabled ? "is-disabled" : ""
      }`}
      ref={rootRef}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        id={id}
        className="lms-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        disabled={disabled}
        onClick={toggleOpen}
      >
        <span className="lms-select-value">
          {!hasSelection && (
            <span className="lms-select-placeholder">{placeholder}</span>
          )}
          {hasSelection && multiple && (
            <span className="lms-select-chips">
              {selectedOptions.map((option) => (
                <span className="lms-select-chip" key={option.value}>
                  {option.text}
                </span>
              ))}
            </span>
          )}
          {hasSelection && !multiple && selectedOptions[0].text}
        </span>
        <ExpandMoreIcon className="lms-select-caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="lms-select-menu">
          {search && (
            <div className="lms-select-search">
              <SearchIcon aria-hidden="true" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                placeholder="Type to search…"
                aria-label={`Search ${placeholder}`}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          )}
          <ul
            className="lms-select-options"
            role="listbox"
            aria-label={ariaLabel || placeholder}
            aria-multiselectable={multiple || undefined}
          >
            {filteredOptions.length === 0 && (
              <li className="lms-select-empty">No matches found</li>
            )}
            {filteredOptions.map((option, index) => {
              const selected = selectedValues.includes(String(option.value));
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={selected}
                  className={`lms-select-option ${
                    selected ? "is-selected" : ""
                  } ${index === activeIndex ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                >
                  <span>{option.text}</span>
                  {selected && (
                    <CheckIcon className="lms-select-check" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default DashboardSelect;
