// Table Component
import { splitProps } from "solid-js";

export interface Column<T> {
  key: keyof T | string;
  header: string;
  cell?: (item: T, index: number) => import("solid-js").JSX.Element;
  class?: string;
}

export interface TableProps<T> {
  data: T[];
  columns: Column<T>[];
  class?: string;
  rowKey?: (item: T, index: number) => string;
  onRowClick?: (item: T, index: number) => void;
  emptyMessage?: string;
  loading?: boolean;
}

export default function Table<T>(props: TableProps<T>) {
  const [local] = splitProps(props, [
    "data",
    "columns",
    "class",
    "rowKey",
    "onRowClick",
    "emptyMessage",
    "loading",
  ]);

  const getValue = (item: T, key: string): any => {
    const keys = key.split(".");
    let value: any = item;
    for (const k of keys) {
      value = value?.[k];
    }
    return value;
  };

  return (
    <div class={`table-wrapper ${local.class || ""}`}>
      <table class="data-table">
        <thead>
          <tr>
            {local.columns.map((column) => (
              <th class={column.class}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {local.loading ? (
            <tr>
              <td class="loading-cell" colspan={local.columns.length}>
                <div class="loading">Loading...</div>
              </td>
            </tr>
          ) : local.data.length === 0 ? (
            <tr>
              <td class="empty-cell" colspan={local.columns.length}>
                {local.emptyMessage || "No data available"}
              </td>
            </tr>
          ) : (
            local.data.map((item, index) => {
              const rowKey = local.rowKey?.(item, index) || index;
              return (
                <tr
                  class={local.onRowClick ? "clickable-row" : ""}
                  onClick={() => local.onRowClick?.(item, index)}
                >
                  {local.columns.map((column) => (
                    <td class={column.class}>
                      {column.cell
                        ? column.cell(item, index)
                        : getValue(item, column.key as string)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
