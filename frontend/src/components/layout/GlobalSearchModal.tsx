import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Building2, Calculator, Users, Home, ArrowRight, MapPin } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { formatCrores } from '../../utils/formatters';

export const GlobalSearchModal: React.FC = () => {
  const {
    searchOpen,
    setSearchOpen,
    projects,
    boqItems,
    employees,
    crmLeads,
    crmUnits,
    setActiveProjectId,
    navigateTo,
  } = useERP();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedProjects = projects
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchedBOQ = boqItems
      .filter(
        (b) =>
          q &&
          (b.boqCode.toLowerCase().includes(q) ||
            b.description.toLowerCase().includes(q) ||
            b.isCode.toLowerCase().includes(q))
      )
      .slice(0, 4);

    const matchedStaff = employees
      .filter(
        (e) =>
          q &&
          (e.name.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q) ||
            e.empCode.toLowerCase().includes(q))
      )
      .slice(0, 4);

    const matchedLeads = crmLeads
      .filter(
        (l) =>
          q &&
          (l.buyerName.toLowerCase().includes(q) ||
            l.preferredUnitType.toLowerCase().includes(q) ||
            l.source.toLowerCase().includes(q))
      )
      .slice(0, 4);

    const matchedUnits = crmUnits
      .filter(
        (u) =>
          q &&
          (u.unitNumber.toLowerCase().includes(q) ||
            (u.buyerName || '').toLowerCase().includes(q) ||
            u.configuration.toLowerCase().includes(q))
      )
      .slice(0, 4);

    return { matchedProjects, matchedBOQ, matchedStaff, matchedLeads, matchedUnits };
  }, [query, projects, boqItems, employees, crmLeads, crmUnits]);

  if (!searchOpen) return null;

  const hasAnyResult =
    results.matchedProjects.length > 0 ||
    results.matchedBOQ.length > 0 ||
    results.matchedStaff.length > 0 ||
    results.matchedLeads.length > 0 ||
    results.matchedUnits.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-16 px-4">
      <div className="w-full max-w-2xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
          <Search className="w-4 h-4 text-[#B99A65]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, BOQ codes (IS 456 / M50), staff, CRM buyers, or units..."
            className="flex-1 bg-transparent text-sm text-[#26352F] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none"
          />
          <button
            onClick={() => setSearchOpen(false)}
            className="p-1 rounded-md text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
          {!hasAnyResult && (
            <div className="py-10 text-center text-sm text-[#718078] dark:text-[#9BB1A7]">
              No matching records found for &ldquo;{query}&rdquo;.
            </div>
          )}

          {results.matchedProjects.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                Projects
              </div>
              <div className="space-y-1">
                {results.matchedProjects.map((p) => (
                  <div
                    key={p.id}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] transition-colors gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProjectId(p.id);
                        navigateTo('executive', 'executive-dashboard');
                        setSearchOpen(false);
                      }}
                      className="flex-1 flex items-center justify-between text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Building2 className="w-4 h-4 text-[#27865A] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                            {p.name}
                          </div>
                          <div className="text-xs text-[#718078] dark:text-[#9BB1A7] truncate">
                            {p.code} · {p.city} · {p.type}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                          {formatCrores(p.baselineBudget)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#B99A65]" />
                      </div>
                    </button>
                    <button
                      type="button"
                      title="Open on Live Project Map"
                      onClick={() => {
                        setActiveProjectId(p.id);
                        navigateTo('site', 'project-location-map');
                        setSearchOpen(false);
                      }}
                      className="p-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] text-[#062B23] dark:text-[#E8C58C] hover:bg-[#062B23] hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {results.matchedBOQ.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                Master BOQ Items
              </div>
              <div className="space-y-1">
                {results.matchedBOQ.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      setActiveProjectId(b.projectId);
                      navigateTo('office', 'office-estimation');
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Calculator className="w-4 h-4 text-[#B99A65] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                          {b.boqCode} — {b.description}
                        </div>
                        <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          {b.isCode} · {b.boqQty} {b.unit}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedStaff.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                Personnel & HR
              </div>
              <div className="space-y-1">
                {results.matchedStaff.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => {
                      setActiveProjectId(e.projectId);
                      navigateTo('office', 'office-hr');
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Users className="w-4 h-4 text-[#27865A] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                          {e.name} ({e.empCode})
                        </div>
                        <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          {e.designation} · {e.department}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {(results.matchedLeads.length > 0 || results.matchedUnits.length > 0) && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                CRM Leads & Tower Units
              </div>
              <div className="space-y-1">
                {results.matchedLeads.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => {
                      setActiveProjectId(l.projectId);
                      navigateTo('crm', 'crm-workspace', 'leads');
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Home className="w-4 h-4 text-[#D69A28] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                          {l.buyerName} · {l.preferredUnitType}
                        </div>
                        <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          {l.source} · Budget ₹{l.budgetCr} Cr · {l.stage}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                  </button>
                ))}
                {results.matchedUnits.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setActiveProjectId(u.projectId);
                      navigateTo('crm', 'crm-workspace', 'matrix');
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Home className="w-4 h-4 text-[#27865A] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                          Unit {u.unitNumber} ({u.configuration})
                        </div>
                        <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          {u.towerWing} · {u.status} · {formatCrores(u.basePrice)}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
