/* frontend/src/components/CustomSelect.jsx */
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

const normalizeSearch = (val) =>
  String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const CustomSelect = ({ id, value, onChange, options, placeholder, className = "", triggerClassName = "", textClassName = "", multiple = false, searchable = false, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);

  useLayoutEffect(() => {
    if (disabled) {
      setIsOpen(false);
      return;
    }
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const dropdownMaxHeight = 256; // aprox max-h-64
      
      const openUpwards = spaceBelow < dropdownMaxHeight && spaceAbove > spaceBelow;

      setPosition({
        top: openUpwards ? undefined : rect.bottom + 8,
        bottom: openUpwards ? window.innerHeight - rect.top + 8 : undefined,
        left: rect.left,
        width: rect.width,
      });
      setSearchQuery(""); // Reset search on open
    }
  }, [isOpen, disabled]);

  useEffect(() => {
    if (!isOpen || disabled) return undefined;

    const handlePointerDownOutside = (event) => {
      const target = event.target;
      if (buttonRef.current?.contains(target) || dropdownRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, disabled]);

  const selectedValues = multiple ? (typeof value === 'string' && value ? value.split(',').map(v => v.trim()) : []) : [];
  const selectedOption = !multiple ? options.find(opt => opt.value === value && !opt.isHeader) : null;

  const handleOptionClick = (optionValue) => {
    if (multiple) {
      let newValues;
      if (selectedValues.includes(optionValue)) {
        newValues = selectedValues.filter(v => v !== optionValue);
      } else {
        newValues = [...selectedValues, optionValue];
      }
      onChange(newValues.join(', '));
    } else {
      onChange(optionValue);
      setIsOpen(false);
    }
  };

  const isSelected = (val) => multiple ? selectedValues.includes(val) : value === val;

  const normalizedQuery = normalizeSearch(searchQuery);
  const filteredOptions = options.filter((opt) => {
    if (opt.isHeader) return true;
    if (!normalizedQuery) return true;
    const rawSearch =
      typeof opt.searchText === 'string' && opt.searchText.trim().length > 0
        ? opt.searchText
        : typeof opt.label === 'string'
        ? opt.label
        : String(opt.value ?? '');
    return normalizeSearch(rawSearch).includes(normalizedQuery);
  });

  // Filtrar cabeceras que se han quedado sin hijos por la búsqueda
  const finalOptions = [];
  let currentHeader = null;
  filteredOptions.forEach((opt) => {
    if (opt.isHeader) {
      currentHeader = opt;
    } else {
      if (currentHeader) {
        finalOptions.push(currentHeader);
        currentHeader = null;
      }
      finalOptions.push(opt);
    }
  });

  const dropdownPortal = isOpen && !disabled
    ? createPortal(
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          ref={dropdownRef}
          style={{
            position: 'fixed',
            top: position.top !== undefined ? `${position.top}px` : 'auto',
            bottom: position.bottom !== undefined ? `${position.bottom}px` : 'auto',
            left: `${position.left}px`,
            minWidth: `${position.width}px`,
            maxWidth: 'calc(100vw - 24px)',
          }}
          className={`no-swipe bg-bg-secondary border border-transparent dark:border dark:border-white/10 rounded-xl shadow-lg z-[9999] flex flex-col ${
            position.bottom !== undefined ? 'animate-[fade-in-down_0.2s_ease_out]' : 'animate-[fade-in-up_0.2s_ease_out]'
          }`}
        >
          {searchable && (
            <div className="p-2 pb-2 border-b border-black/5 dark:border-white/10 shrink-0 bg-bg-secondary rounded-t-xl">
              <input
                type="text"
                autoFocus
                placeholder="Buscar..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/5 dark:bg-white/5 rounded-lg px-3 py-2 text-sm outline-none text-text-primary focus:ring-1 focus:ring-accent"
              />
            </div>
          )}

          <div className={`max-h-64 overflow-y-auto overscroll-contain flex flex-col gap-1 p-2 ${searchable ? 'pt-1' : ''}`}>
            {finalOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-sm text-text-secondary">Sin resultados</div>
            ) : (
              finalOptions.map((option, idx) =>
                option.isHeader ? (
                  <div key={`header-${idx}`} className="px-3 py-1.5 mt-1 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                    {option.label}
                  </div>
                ) : (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleOptionClick(option.value)}
                    className={`block w-full text-left px-3 py-2 transition-colors duration-200 rounded-md text-sm shrink-0 ${
                      isSelected(option.value)
                        ? 'bg-accent/10 text-accent font-medium'
                        : 'text-text-primary hover:bg-accent/10 hover:text-accent'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              )
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className={`relative ${className}`} ref={buttonRef}>
      <button
        id={id}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 text-left outline-none transition box-border ${disabled ? 'cursor-not-allowed opacity-50' : ''} ${triggerClassName || 'rounded-xl px-4 py-3 text-text-primary border border-transparent dark:border dark:border-white/10 bg-bg-secondary hover:bg-bg-secondary/80'}`}
        disabled={disabled}
      >
        <span className={textClassName || `text-sm font-bold truncate flex-1 ${(!multiple && selectedOption) || (multiple && selectedValues.length > 0) ? 'text-text-primary' : 'text-text-secondary'}`}>
          {multiple 
            ? (selectedValues.length > 0 ? selectedValues.join(', ') : placeholder) 
            : (selectedOption ? selectedOption.label : placeholder)
          }
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform duration-200 text-text-secondary ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {dropdownPortal}
    </div>
  );
};

export default CustomSelect;
