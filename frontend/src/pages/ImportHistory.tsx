import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ImportJobSummary,
  RowValidationError,
  downloadErrorReportCsv,
  downloadOriginalImportFile,
  fetchImportHistory,
  fetchImportJobDetails,
} from '../services/importApi';
import { ImportButton } from '../components/import/ImportButton';

export const ImportHistory: React.FC = () => {
  const [jobs, setJobs] = useState<ImportJobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetails, setSelectedDetails] = useState<{
    job: ImportJobSummary & { columnMappingJson?: string };
    items: Array<{
      id: string;
      rowNumber: number;
      recordKey: string;
      action: string;
      status: string;
      rawDataJson: string;
      mappedDataJson: string;
      errorMessage: string | null;
    }>;
    errors: RowValidationError[];
  } | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchImportHistory({
        category: categoryFilter,
        status: statusFilter,
        search: searchFilter.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setJobs(list);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load import history.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, searchFilter, startDate, endDate]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const totals = useMemo(() => {
    return jobs.reduce(
      (acc, job) => {
        acc.jobs += 1;
        acc.rows += job.totalRows || 0;
        acc.committed += (job.insertedRows || 0) + (job.updatedRows || 0);
        acc.failed += job.failedRows || 0;
        return acc;
      },
      { jobs: 0, rows: 0, committed: 0, failed: 0 }
    );
  }, [jobs]);

  const handleOpenDetails = async (jobId: string) => {
    setDetailLoading(true);
    try {
      const details = await fetchImportJobDetails(jobId);
      setSelectedDetails(details);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed loading job details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const parsedMapping = useMemo(() => {
    if (!selectedDetails?.job.columnMappingJson) return {};
    try {
      return JSON.parse(selectedDetails.job.columnMappingJson) as Record<string, string | null>;
    } catch {
      return {};
    }
  }, [selectedDetails]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C]">
            Office Management · Enterprise Bulk Data Integration
          </div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
            Excel / CSV Import Hub &amp; Audit History
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
            Launch validated spreadsheet imports across all ERP modules, inspect row-level logs, download error reports, or retrieve archived source files.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadJobs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <ImportButton
            variant="primary"
            label="New Bulk Import"
            moduleTitle="Enterprise Import Center"
            onImportSuccess={() => loadJobs()}
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Total Import Batches</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#26352F] dark:text-[#F0ECE3] mt-1">
            {totals.jobs}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Rows Parsed</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#26352F] dark:text-[#F0ECE3] mt-1">
            {totals.rows.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Committed (Insert + Update)</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#27865A] mt-1">
            {totals.committed.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Failed / Invalid Rows</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#DC5555] mt-1">
            {totals.failed.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
            Search File, Module, or User
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="e.g. employees.xlsx, BOQ, Rajesh..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            />
          </div>
        </div>

        <div className="min-w-[165px]">
          <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
            Division
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          >
            <option value="ALL">All ERP Divisions</option>
            <option value="Office Management">Office Management</option>
            <option value="Site Management">Site Management</option>
            <option value="Approval Management">Approval Management</option>
            <option value="CRM">CRM</option>
            <option value="Real Estate">Real Estate</option>
          </select>
        </div>

        <div className="min-w-[165px]">
          <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
            Job Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Completed with Errors">Completed with Errors</option>
            <option value="Rolled Back">Rolled Back</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
            From Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
            To Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          />
        </div>

        {(categoryFilter !== 'ALL' || statusFilter !== 'ALL' || searchFilter || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('ALL');
              setStatusFilter('ALL');
              setSearchFilter('');
              setStartDate('');
              setEndDate('');
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#B99A65] hover:text-[#26352F] dark:hover:text-white cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555]">
          {errorMsg}
        </div>
      )}

      {/* History Table */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF]/60 dark:bg-[#133A2F] text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                <th className="py-3 px-4">Timestamp &amp; Job ID</th>
                <th className="py-3 px-4">Module &amp; Dataset</th>
                <th className="py-3 px-4">Uploaded File</th>
                <th className="py-3 px-4 text-right">Rows</th>
                <th className="py-3 px-4 text-right">Ins / Upd / Skip / Fail</th>
                <th className="py-3 px-4">Imported By</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#718078]">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading import audit history...
                  </td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#718078] dark:text-[#9BB1A7]">
                    No Excel or CSV imports recorded yet. Click <span className="font-semibold">New Bulk Import</span> or use the Import button inside any ERP module.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-[#F8F5EF] dark:hover:bg-[#182220] transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-[11px] text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                        {new Date(job.startedAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                      <div className="font-mono text-[10px] text-[#B99A65]">{job.id}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {job.entityLabel}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {job.category}
                        {job.projectName ? ` · ${job.projectName}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="flex items-center gap-1.5 font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#27865A] shrink-0" />
                        <span className="truncate">{job.fileName}</span>
                      </div>
                      <div className="font-mono text-[10px] text-[#718078] tabular-nums">
                        {(job.fileSizeBytes / 1024).toFixed(1)} KB · {job.duplicateStrategy}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {job.totalRows}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="text-[#27865A]">{job.insertedRows}</span>
                      {' / '}
                      <span className="text-[#062B23] dark:text-[#E8C58C]">{job.updatedRows}</span>
                      {' / '}
                      <span className="text-[#D69A28]">{job.skippedRows}</span>
                      {' / '}
                      <span className="text-[#DC5555]">{job.failedRows}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">
                        {job.importedByName}
                      </div>
                      <div className="font-mono text-[10px] text-[#718078]">
                        @{job.importedByUsername}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {job.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#27865A]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </span>
                      ) : job.status === 'Rolled Back' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#DC5555]">
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Rolled Back</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D69A28]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{job.status}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(job.id)}
                          title="View Details & Mapping"
                          className="p-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-[#26352F] dark:text-[#F0ECE3] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {job.failedRows > 0 && (
                          <button
                            type="button"
                            onClick={() => downloadErrorReportCsv(job.id)}
                            title="Download Error Report CSV"
                            className="p-1.5 rounded-md border border-[#DC5555]/40 text-[#DC5555] hover:bg-[#DC5555]/10 cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {job.hasOriginalFile === 1 && (
                          <button
                            type="button"
                            onClick={() => downloadOriginalImportFile(job.id, job.fileName)}
                            title="Download Original Uploaded File"
                            className="p-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] text-[#27865A] hover:border-[#27865A] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Job Detail Modal */}
      {(detailLoading || selectedDetails) && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F8F5EF] dark:bg-[#0B221D] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] text-[#B99A65]">
                  {selectedDetails?.job.id || 'Loading...'}
                </div>
                <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Import Job Audit Details — {selectedDetails?.job.entityLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-1.5 rounded-lg text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="p-12 text-center text-xs text-[#718078]">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                Loading job audit trail...
              </div>
            ) : (
              selectedDetails && (
                <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="text-[11px] text-[#718078]">File Name</div>
                      <div className="font-semibold truncate mt-0.5">
                        {selectedDetails.job.fileName}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="text-[11px] text-[#718078]">Strategy / Commit Mode</div>
                      <div className="font-mono font-semibold mt-0.5">
                        {selectedDetails.job.duplicateStrategy} · {selectedDetails.job.commitMode}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="text-[11px] text-[#718078]">Inserted / Updated</div>
                      <div className="font-mono font-bold tabular-nums text-[#27865A] mt-0.5">
                        {selectedDetails.job.insertedRows} / {selectedDetails.job.updatedRows}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4EEE4] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="text-[11px] text-[#718078]">Skipped / Failed</div>
                      <div className="font-mono font-bold tabular-nums text-[#DC5555] mt-0.5">
                        {selectedDetails.job.skippedRows} / {selectedDetails.job.failedRows}
                      </div>
                    </div>
                  </div>

                  {/* Column Mappings */}
                  <div>
                    <h4 className="font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-2">
                      Column Mapping Snapshot
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {Object.entries(parsedMapping).map(([excelCol, dbField]) => (
                        <div
                          key={excelCol}
                          className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0B221D] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{excelCol}</span>
                          <span className="font-mono text-[11px] text-[#27865A] shrink-0">
                            {dbField || 'Ignored'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Validation Errors */}
                  {selectedDetails.errors.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-[#DC5555]">
                          Validation Errors ({selectedDetails.errors.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => downloadErrorReportCsv(selectedDetails.job.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC5555] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Error CSV</span>
                        </button>
                      </div>
                      <div className="border border-[#DC5555]/30 rounded-lg max-h-48 overflow-y-auto divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                        {selectedDetails.errors.map((err, i) => (
                          <div key={i} className="px-3 py-2 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-mono font-semibold text-[#DC5555]">
                                Row {err.rowNumber}
                              </span>
                              {' · '}
                              <span className="font-semibold">{err.excelColumn || err.fieldName}</span>
                              {' — '}
                              <span>{err.errorMessage}</span>
                            </div>
                            {err.rawValue && (
                              <span className="font-mono text-[11px] text-[#B99A65] shrink-0">
                                {err.rawValue}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Row Processing Items */}
                  <div>
                    <h4 className="font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-2">
                      Row Audit Trail ({selectedDetails.items.length} rows)
                    </h4>
                    <div className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg max-h-56 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                          <tr>
                            <th className="py-2 px-3">Row</th>
                            <th className="py-2 px-3">Record Key</th>
                            <th className="py-2 px-3">Action</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {selectedDetails.items.slice(0, 200).map((it) => (
                            <tr key={it.id}>
                              <td className="py-1.5 px-3 font-mono tabular-nums">#{it.rowNumber}</td>
                              <td className="py-1.5 px-3 font-mono">{it.recordKey || '—'}</td>
                              <td className="py-1.5 px-3 font-semibold">{it.action}</td>
                              <td className="py-1.5 px-3">{it.status}</td>
                              <td className="py-1.5 px-3 text-[#718078]">
                                {it.errorMessage || 'OK'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
