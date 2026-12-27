import { useMemo, useState } from "react";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  flexRender,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  X,
} from "lucide-react";
import "./AdminDataTable.css";

const columnId = (column) => column.id ?? column.accessorKey;
const readHidden = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? [];
  } catch {
    return [];
  }
};

const TABLE_FEATURES = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
});

/**
 * Reusable TanStack Table v9 wrapper for Admin Panel datasets.
 * Supports global search, multi-column faceted select filters, sorting,
 * pagination, page-size switching, and optional CSV export action.
 */
const AdminDataTable = ({
  data = [],
  columns: allColumns = [],
  searchPlaceholder = "Tabloda ara...",
  facets = [], // [{ columnId, label, options?: [{ value, label }] }]
  defaultPageSize = 15,
  emptyText = "Kayıt bulunamadı.",
  onExportCsv = null,
  exportLabel = "CSV İndir",
  exporting = false,
  compact = false,
}) => {
  // Sütun ve yoğunluk tercihi tabloya özeldir, tarayıcıda saklanır
  const storageKey = `adt:${allColumns.map(columnId).join("|")}`;
  const [hidden, setHidden] = useState(() => readHidden(storageKey));
  const [dense, setDense] = useState(() => localStorage.getItem("admin-density") === "compact");
  const columns = useMemo(() => allColumns.filter((column) => !hidden.includes(columnId(column))), [allColumns, hidden]);
  const toggleColumn = (id) => {
    const next = hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id];
    if (next.length >= allColumns.length) return;
    localStorage.setItem(storageKey, JSON.stringify(next));
    setHidden(next);
  };
  const toggleDensity = () => {
    localStorage.setItem("admin-density", dense ? "comfortable" : "compact");
    setDense(!dense);
  };

  const [sorting, setSorting] = useState([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: defaultPageSize });

  const table = useTable(
    {
      features: TABLE_FEATURES,
      data,
      columns,
      state: { sorting, globalFilter, columnFilters, pagination },
      onSortingChange: setSorting,
      onGlobalFilterChange: setGlobalFilter,
      onColumnFiltersChange: setColumnFilters,
      onPaginationChange: setPagination,
    },
    (state) => state,
  );

  const facetOptionsMap = useMemo(() => {
    const map = {};
    for (const facet of facets) {
      if (facet.options?.length) {
        map[facet.columnId] = facet.options;
      } else {
        const vals = Array.from(
          new Set(
            data
              .map((row) => row?.[facet.columnId])
              .filter((v) => v !== undefined && v !== null && String(v).trim() !== ""),
          ),
        ).sort();
        map[facet.columnId] = vals.map((v) => ({ value: String(v), label: String(v) }));
      }
    }
    return map;
  }, [data, facets]);

  const activeFilterCount =
    (globalFilter ? 1 : 0) + columnFilters.filter((f) => f.value !== "" && f.value != null).length;

  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = (table.state?.pagination?.pageIndex ?? pagination.pageIndex) + 1;
  const currentPageSize = table.state?.pagination?.pageSize ?? pagination.pageSize;

  const setFacetValue = (columnId, val) => {
    const col = table.getColumn(columnId);
    if (!col) return;
    col.setFilterValue(val === "" ? undefined : val);
  };

  const getFacetValue = (columnId) => {
    const col = table.getColumn(columnId);
    return col?.getFilterValue() ?? "";
  };

  const clearAllFilters = () => {
    setGlobalFilter("");
    setColumnFilters([]);
  };

  return (
    <div className={`adt ${compact || dense ? "adt--compact" : ""}`}>
      <div className="adt__toolbar">
        <div className="adt__search">
          <Search size={14} />
          <input
            type="search"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </div>

        <div className="adt__filters">
          {facets.map((facet) => (
            <select
              key={facet.columnId}
              className="adt__select"
              value={String(getFacetValue(facet.columnId))}
              onChange={(e) => setFacetValue(facet.columnId, e.target.value)}
              aria-label={facet.label}
            >
              <option value="">{facet.label}: Tümü</option>
              {(facetOptionsMap[facet.columnId] || []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {activeFilterCount > 0 && (
            <button
              type="button"
              className="adt__clear"
              onClick={clearAllFilters}
              title="Filtreleri sıfırla"
            >
              <X size={13} /> Temizle
            </button>
          )}
        </div>

        <div className="adt__actions">
          <details className="adt__columns">
            <summary className="admin-btn admin-btn--secondary">Görünüm</summary>
            <div>
              <label><input type="checkbox" checked={dense} onChange={toggleDensity} /> Sıkı satırlar</label>
              {allColumns.map((column) => (
                <label key={columnId(column)}>
                  <input type="checkbox" checked={!hidden.includes(columnId(column))} onChange={() => toggleColumn(columnId(column))} /> {typeof column.header === "string" ? column.header : columnId(column)}
                </label>
              ))}
            </div>
          </details>
          <span className="adt__count">
            <strong>{filteredCount}</strong> / {data.length} kayıt
          </span>
          {onExportCsv && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary adt__export"
              onClick={onExportCsv}
              disabled={exporting}
            >
              <Download size={13} /> {exporting ? "Hazırlanıyor..." : exportLabel}
            </button>
          )}
        </div>
      </div>

      <div className="admin-table-wrapper adt__wrap">
        <table className="admin-table adt__table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={canSort ? "is-sortable" : ""}
                      aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
                      tabIndex={canSort ? 0 : undefined}
                      onKeyDown={canSort ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); header.column.toggleSorting(); } } : undefined}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                    >
                      <span className="adt__th">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          <span className={`adt__sort ${sorted ? "is-active" : ""}`}>
                            {sorted === "asc" ? (
                              <ArrowUp size={12} />
                            ) : sorted === "desc" ? (
                              <ArrowDown size={12} />
                            ) : (
                              <ArrowUpDown size={12} />
                            )}
                          </span>
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={Math.max(1, columns.length)} className="adt__empty">
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="adt__footer">
        <label className="adt__pagesize">
          Sayfa başına:
          <select
            value={currentPageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
          >
            {[10, 15, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <div className="adt__pager">
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Önceki sayfa"
          >
            <ChevronLeft size={14} />
          </button>
          <span>
            Sayfa <strong>{currentPage}</strong> / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Sonraki sayfa"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminDataTable;
