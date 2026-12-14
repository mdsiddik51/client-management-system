'use client';

import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import {
  Search,
  X,
  Check,
  Loader2,
  AlertCircle,
  FolderKanban,
  RefreshCw,
  Building2,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

function getAssignedEmployeesList(project) {
  if (!project) return [];
  if (Array.isArray(project.assignedEmployees) && project.assignedEmployees.length > 0) {
    return project.assignedEmployees;
  }
  if (project.assignedEmployee) {
    return [project.assignedEmployee];
  }
  return [];
}

function getAssignmentSummary(project) {
  const list = getAssignedEmployeesList(project);
  if (list.length === 0) {
    return { isUnassigned: true, label: 'Unassigned' };
  }
  const firstName = list[0]?.name || 'Assigned';
  const label = list.length > 1 ? `${firstName} +${list.length - 1}` : firstName;
  return { isUnassigned: false, label };
}

export function ProjectSearchSelect({
  label = 'Project *',
  value = null,
  onChange,
  placeholder = 'Search projects by name or client name...',
  disabled = false,
  error: validationError = '',
  className,
}) {
  const [isSearching, setIsSearching] = useState(!value);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const requestIdRef = useRef(0);
  const cacheRef = useRef(new Map());
  const hasFetchedInitialRef = useRef(false);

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

  const fetchProjects = useCallback(async (searchTerm, { force = false } = {}) => {
    const trimmed = (searchTerm || '').trim();
    const cacheKey = trimmed.toLowerCase();

    if (!force && cacheRef.current.has(cacheKey)) {
      setProjects(cacheRef.current.get(cacheKey));
      setFetchError(null);
      setLoading(false);
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    setFetchError(null);

    const qs = trimmed
      ? `?limit=100&search=${encodeURIComponent(trimmed)}`
      : '?limit=100';
    const { data: res, error: apiErr } = await api.get(`/api/projects${qs}`);

    if (currentRequestId !== requestIdRef.current) return;

    if (apiErr) {
      setFetchError(apiErr || 'Failed to load projects.');
      setProjects([]);
    } else {
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      cacheRef.current.set(cacheKey, list);
      setProjects(list);
      setHighlightedIndex(-1);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const trimmed = query.trim();
    const delay = !hasFetchedInitialRef.current && trimmed === '' ? 0 : 250;
    hasFetchedInitialRef.current = true;

    const timer = setTimeout(() => {
      fetchProjects(trimmed);
    }, delay);

    return () => clearTimeout(timer);
  }, [query, isOpen, fetchProjects]);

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

  const handleSelect = (proj) => {
    onChange?.(proj);
    setIsSearching(false);
    setIsOpen(false);
    setQuery('');
    setHighlightedIndex(-1);
  };

  const handleClear = () => {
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

  const unassignedCount = projects.filter((proj) => getAssignmentSummary(proj).isUnassigned).length;
  const effectiveOnlyUnassigned = onlyUnassigned && unassignedCount > 0;
  const displayedProjects = effectiveOnlyUnassigned
    ? projects.filter((proj) => getAssignmentSummary(proj).isUnassigned)
    : projects;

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
      if (displayedProjects.length > 0) {
        setHighlightedIndex((prev) => (prev < displayedProjects.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (displayedProjects.length > 0) {
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : displayedProjects.length - 1));
      }
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && displayedProjects[highlightedIndex]) {
      e.preventDefault();
      handleSelect(displayedProjects[highlightedIndex]);
    }
  };

  const selectedId = value?._id || value?.id || null;
  const listboxId = useId();
  const selectedAssignment = getAssignmentSummary(value);
  const selectedClientName = value?.client?.fullName || value?.client?.company || 'No client linked';

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <label className="block text-xs font-semibold text-[var(--sidebar-text)] mb-1.5">
          {label}
        </label>
      )}

      {!isSearching && value && selectedId ? (
        <div
          className={cn(
            'p-3 rounded-xl bg-[var(--surface-secondary)] border flex flex-col sm:flex-row sm:items-center justify-between gap-3',
            validationError ? 'border-red-500' : 'border-[var(--border)]'
          )}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FFF0EA] dark:bg-[#FF3C00]/15 text-[#FF3C00] flex items-center justify-center flex-shrink-0 mt-0.5">
              <FolderKanban className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {value.title}
                </p>
                {value.status && <Badge variant={value.status}>{value.status}</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Building2 className="w-3 h-3 text-[var(--text-muted)] flex-shrink-0" />
                  {selectedClientName}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 font-medium',
                    selectedAssignment.isUnassigned
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  )}
                >
                  <Users className="w-3 h-3 flex-shrink-0" />
                  {selectedAssignment.isUnassigned
                    ? 'Unassigned project'
                    : `Team: ${selectedAssignment.label}`}
                </span>
              </div>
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
              onClick={handleClear}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border)] bg-[var(--surface)] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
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
              aria-label="Search projects by name or client name"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-autocomplete="list"
              role="combobox"
              className={cn(
                'w-full pl-9 pr-20 py-2 text-sm rounded-lg bg-[var(--surface)] border text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 transition-all disabled:opacity-50',
                validationError
                  ? 'border-red-500 focus:ring-red-500/20 focus:border-red-500'
                  : 'border-[var(--border)] focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]'
              )}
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
                  aria-label="Clear project search"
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
              className="absolute z-50 left-0 right-0 mt-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xl max-h-64 overflow-y-auto"
            >
              {loading && projects.length === 0 ? (
                <div className="px-4 py-5 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF3C00]" />
                  <span>Loading available projects...</span>
                </div>
              ) : fetchError ? (
                <div className="p-4 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    <span>{fetchError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchProjects(query, { force: true })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF3C00] hover:underline"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : projects.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                  {query.trim()
                    ? 'No projects match your search. Try another project or client name.'
                    : 'No projects available yet. Create or approve a project first.'}
                </div>
              ) : (
                <>
                  {unassignedCount > 0 && (
                    <div className="px-3.5 py-2 border-b border-[var(--border-light)] bg-[var(--surface-secondary)] flex items-center justify-between gap-2 sticky top-0 z-10">
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        {displayedProjects.length} project{displayedProjects.length === 1 ? '' : 's'} shown
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyUnassigned((prev) => !prev);
                          setHighlightedIndex(-1);
                        }}
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors',
                          effectiveOnlyUnassigned
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-[var(--surface)] text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                        )}
                      >
                        Unassigned only ({unassignedCount})
                      </button>
                    </div>
                  )}
                  <div className="py-1 divide-y divide-[var(--border-light)]">
                    {displayedProjects.map((proj, index) => {
                    const projId = proj._id || proj.id;
                    const isSelected = selectedId && String(selectedId) === String(projId);
                    const isHighlighted = index === highlightedIndex;
                    const assignment = getAssignmentSummary(proj);
                    const clientLabel =
                      proj.client?.fullName || proj.client?.company || 'No client linked';

                    return (
                      <button
                        key={projId}
                        type="button"
                        role="option"
                        aria-selected={Boolean(isSelected)}
                        onClick={() => handleSelect(proj)}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={cn(
                          'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors',
                          isHighlighted || isSelected
                            ? 'bg-[#FFF0EA]/70 dark:bg-[#FF3C00]/15'
                            : 'hover:bg-[var(--surface-secondary)]'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {proj.title}
                            </p>
                            {proj.status && (
                              <Badge variant={proj.status}>{proj.status}</Badge>
                            )}
                            {assignment.isUnassigned && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50">
                                Unassigned
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-xs text-[var(--text-secondary)]">
                            <span className="truncate">Client: {clientLabel}</span>
                            {!assignment.isUnassigned && (
                              <span className="truncate text-emerald-600 dark:text-emerald-400">
                                Assigned: {assignment.label}
                              </span>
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
                </>
              )}
            </div>
          )}
        </div>
      )}

      {validationError && (
        <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{validationError}</p>
      )}
    </div>
  );
}

export default ProjectSearchSelect;
