'use client';

import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import { Search, X, Check, Loader2, AlertCircle, UserCheck, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';

export function EmployeeSearchSelect({
  label = 'Assign Employee',
  value = null,
  onChange,
  placeholder = 'Search employee by name or email...',
  disabled = false,
  className,
}) {
  const [isSearching, setIsSearching] = useState(!value);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const requestIdRef = useRef(0);
  const cacheRef = useRef(new Map());
  const hasFetchedInitialRef = useRef(false);

  // Sync mode when external value changes (e.g., opening Create vs Edit modal)
  useEffect(() => {
    if (value && (value._id || value.id)) {
      setIsSearching(false);
      setIsOpen(false);
      setQuery('');
    } else {
      setIsSearching(true);
      setQuery('');
    }
  }, [value]);

  const fetchEmployees = useCallback(async (searchTerm, { force = false } = {}) => {
    const trimmed = (searchTerm || '').trim();
    const cacheKey = trimmed.toLowerCase();

    if (!force && cacheRef.current.has(cacheKey)) {
      setEmployees(cacheRef.current.get(cacheKey));
      setError(null);
      setLoading(false);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const qs = trimmed ? `?limit=100&search=${encodeURIComponent(trimmed)}` : '?limit=100';
    const { data: res, error: apiErr } = await api.get(`/api/users/assignable${qs}`);

    if (currentRequestId !== requestIdRef.current) return;

    if (apiErr) {
      setError(apiErr || 'Failed to load employees.');
      setEmployees([]);
    } else {
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      cacheRef.current.set(cacheKey, list);
      setEmployees(list);
      setHighlightedIndex(-1);
    }
    setLoading(false);
  }, []);

  // Debounced search whenever dropdown is open and user types
  useEffect(() => {
    if (!isOpen) return;

    const trimmed = query.trim();
    const delay = !hasFetchedInitialRef.current && trimmed === '' ? 0 : 300;
    hasFetchedInitialRef.current = true;

    const timer = setTimeout(() => {
      fetchEmployees(trimmed);
    }, delay);

    return () => clearTimeout(timer);
  }, [query, isOpen, fetchEmployees]);

  // Close dropdown on outside click or tap
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        if (value && (value._id || value.id)) {
          setIsSearching(false);
          setQuery('');
        }
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [value]);

  const handleOpenSearch = () => {
    if (disabled) return;
    setIsSearching(true);
    setIsOpen(true);
    setQuery('');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleSelect = (emp) => {
    onChange?.(emp);
    setIsSearching(false);
    setIsOpen(false);
    setQuery('');
    setHighlightedIndex(-1);
  };

  const handleRemove = () => {
    if (disabled) return;
    onChange?.(null);
    setIsSearching(true);
    setQuery('');
    setIsOpen(false);
  };

  const handleCancelChange = () => {
    setIsSearching(false);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      if (value && (value._id || value.id)) {
        setIsSearching(false);
        setQuery('');
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < employees.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : employees.length - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && employees[highlightedIndex]) {
      e.preventDefault();
      handleSelect(employees[highlightedIndex]);
    }
  };

  const selectedId = value?._id || value?.id || null;
  const listboxId = useId();

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <label className="block text-xs font-semibold text-[var(--sidebar-text)] mb-1.5">
          {label}
        </label>
      )}

      {/* Selected Employee Card */}
      {!isSearching && value && selectedId ? (
        <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={value.name} src={value.image} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {value.name}
                </p>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <UserCheck className="w-3 h-3" />
                  Assigned
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] truncate">{value.email}</p>
              {(value.jobTitle || value.department) && (
                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {[value.jobTitle, value.department].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
            <button
              type="button"
              disabled={disabled}
              onClick={handleOpenSearch}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[#FF3C00] hover:text-[#FF3C00] transition-colors disabled:opacity-50"
            >
              Change
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleRemove}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--surface)] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        /* Searchable Input & Dropdown */
        <div className="relative">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              disabled={disabled}
              onFocus={() => setIsOpen(true)}
              onClick={() => setIsOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label="Search employee by name or email"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-autocomplete="list"
              role="combobox"
              className="w-full pl-9 pr-20 py-2 text-sm rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00] transition-all disabled:opacity-50"
            />

            <div className="absolute right-2 flex items-center gap-1">
              {loading && (
                <Loader2 className="w-4 h-4 text-[#FF3C00] animate-spin mr-1" />
              )}
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {value && selectedId && (
                <button
                  type="button"
                  onClick={handleCancelChange}
                  className="px-2 py-0.5 text-[11px] font-medium rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {isOpen && (
            <div
              id={listboxId}
              role="listbox"
              className="absolute z-50 left-0 right-0 mt-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xl max-h-60 overflow-y-auto"
            >
              {loading && employees.length === 0 ? (
                <div className="px-4 py-5 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF3C00]" />
                  <span>Searching employees...</span>
                </div>
              ) : error ? (
                <div className="p-4 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchEmployees(query, { force: true })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF3C00] hover:underline"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : employees.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                  {query.trim()
                    ? 'No employees found. Try another name or email.'
                    : 'No employees available yet.'}
                </div>
              ) : (
                <div className="py-1 divide-y divide-[var(--border-light)]">
                  {employees.map((emp, index) => {
                    const empId = emp._id || emp.id;
                    const isSelected = selectedId && String(selectedId) === String(empId);
                    const isHighlighted = index === highlightedIndex;
                    return (
                      <button
                        key={empId}
                        type="button"
                        role="option"
                        aria-selected={Boolean(isSelected)}
                        onClick={() => handleSelect(emp)}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={cn(
                          'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors',
                          isHighlighted || isSelected
                            ? 'bg-[#FFF0EA]/70 dark:bg-[#FF3C00]/15'
                            : 'hover:bg-[var(--surface-secondary)]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={emp.name} src={emp.image} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {emp.name}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] truncate">
                              {emp.email}
                            </p>
                            {(emp.jobTitle || emp.department) && (
                              <p className="text-[11px] text-[var(--text-muted)] truncate">
                                {[emp.jobTitle, emp.department].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-[#FF3C00] flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default EmployeeSearchSelect;
