"use client";

import { useMemo, useRef, useState } from "react";
import { Button, Modal, Text } from "@heroui/react";
import { toast, useOverlayState } from "@heroui/react";

type Props = {
  clientId: string;
  onImported: () => void;
};

function parsePreview(csv: string) {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [] as string[], rows: [] as string[][], totalRows: 0 };
  const headers = lines[0].split(",").map((c) => c.trim());
  const rows = lines.slice(1).map((line) => line.split(",").map((c) => c.trim()));
  return { headers, rows: rows.slice(0, 10), totalRows: rows.length };
}

export function CsvImportModal({ clientId, onImported }: Props) {
  const modal = useOverlayState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [csvContent, setCsvContent] = useState("");
  const [previewRequested, setPreviewRequested] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const preview = useMemo(() => parsePreview(csvContent), [csvContent]);

  const onFileChange = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setCsvContent(text);
    setPreviewRequested(false);
    setErrors([]);
  };

  const clearSelectedFile = () => {
    setFileName("");
    setCsvContent("");
    setPreviewRequested(false);
    setErrors([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const runImport = async () => {
    if (!csvContent.trim()) {
      toast.danger("Select a CSV file first.");
      return;
    }
    setImporting(true);
    setErrors([]);
    try {
      const res = await fetch(`/api/clients/${clientId}/keywords/import`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvContent }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        created?: number;
        skipped?: number;
        errors?: string[];
        error?: string;
      };
      if (!res.ok) {
        toast.danger(data.error ?? "Import failed");
        return;
      }
      const errList = data.errors ?? [];
      setErrors(errList);
      toast.success(`Imported ${data.created ?? 0} keywords. ${data.skipped ?? 0} duplicates skipped. ${errList.length} errors.`);
      if (errList.length === 0) {
        modal.close();
      }
      onImported();
    } finally {
      setImporting(false);
    }
  };

  return (
    <>
      <Button variant="secondary" onPress={() => modal.open()}>
        Import CSV
      </Button>
      <Modal.Root state={modal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="3xl">
            <Modal.Dialog aria-label="Import keywords from CSV">
              <Modal.Header>
                <Modal.Heading>Import CSV</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void onFileChange(e.target.files?.[0] ?? null)}
                  className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
                />
                {fileName ? (
                  <div className="flex items-center justify-between rounded-lg border border-[var(--seo-accent)]/35 bg-[var(--seo-accent)]/8 px-3 py-2">
                    <Text className="truncate text-xs font-medium text-[var(--seo-ink)]">Selected: {fileName}</Text>
                    <Button size="sm" variant="secondary" onPress={clearSelectedFile}>
                      Remove
                    </Button>
                  </div>
                ) : null}

                <div className="rounded-lg border border-[var(--seo-border)] bg-slate-50 p-3 text-sm text-[var(--seo-ink)]">
                  <p className="font-semibold">CSV Format:</p>
                  <p>Required column: keyword</p>
                  <p>Optional columns: monthly_volume, difficulty, intent, cluster, priority</p>
                  <p className="mt-2 font-semibold">Example:</p>
                  <pre className="overflow-auto text-xs">
keyword,monthly_volume,difficulty,intent,cluster,priority{"\n"}
seo tools,5400,45,COMMERCIAL,seo software,HIGH{"\n"}
how to do seo,2900,30,INFORMATIONAL,seo basics,MEDIUM
                  </pre>
                </div>

                {previewRequested && preview.totalRows > 0 ? (
                  <div className="rounded-lg border border-[var(--seo-border)]">
                    <div className="border-b border-[var(--seo-border)] px-3 py-2 text-sm text-[var(--seo-mute)]">
                      Found {preview.totalRows} keywords to import (showing first 10)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50">
                            {preview.headers.map((h) => (
                              <th key={h} className="px-3 py-2 font-semibold uppercase">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {preview.rows.map((row, rowIdx) => (
                            <tr key={rowIdx} className="border-t border-[var(--seo-border)]">
                              {preview.headers.map((_, colIdx) => (
                                <td key={colIdx} className="px-3 py-2">
                                  {row[colIdx] ?? ""}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {errors.length > 0 ? (
                  <details className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                    <summary className="cursor-pointer font-semibold">Import warnings ({errors.length})</summary>
                    <ul className="mt-2 list-disc pl-5">
                      {errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button variant="secondary" onPress={() => modal.close()} isDisabled={importing}>
                  Cancel
                </Button>
                <Button
                  variant="secondary"
                  onPress={() => setPreviewRequested(true)}
                  isDisabled={!csvContent.trim() || importing}
                >
                  Preview
                </Button>
                <Button className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => void runImport()} isPending={importing}>
                  {importing ? "Importing keywords..." : "Import"}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
}
