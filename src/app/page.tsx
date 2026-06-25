"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  FileText,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Table,
  FileSpreadsheet,
  RefreshCw,
  Cpu,
  Mail,
  Phone,
  MapPin,
  User,
  Info,
  ExternalLink
} from "lucide-react";

// Types matching the required prompt structure
interface LineItem {
  description: string | null;
  quantity: string | number | null;
  unit_price: string | number | null;
  total: string | number | null;
}

interface InvoiceData {
  vendor_name: string | null;
  vendor_address: string | null;
  vendor_email: string | null;
  vendor_phone: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  bill_to_name: string | null;
  bill_to_address: string | null;
  line_items: LineItem[];
  subtotal: string | number | null;
  tax_rate: string | number | null;
  tax_amount: string | number | null;
  discount: string | number | null;
  grand_total: string | number | null;
  payment_terms: string | null;
  notes: string | null;
  currency: string | null;
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<InvoiceData | null>(null);

  // Export states
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configDetails, setConfigDetails] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to format bytes
  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  // Helper to format values that can be null or empty
  const formatValue = (value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === "") return "-";
    return String(value);
  };

  // Handle Drag Events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Handle Drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      validateAndSetFile(droppedFile);
    }
  };

  // Handle File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  // Validate File
  const validateAndSetFile = (selectedFile: File) => {
    setError(null);
    const validTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
    if (!validTypes.includes(selectedFile.type)) {
      setError("Upload failed. Invalid file type. Please upload a PDF or image (JPG, PNG, JPEG).");
      setFile(null);
      return;
    }
    // Limit to 10MB
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("Upload failed. File size exceeds 10MB limit.");
      setFile(null);
      return;
    }
    setFile(selectedFile);
  };

  const removeFile = () => {
    setFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Trigger file browser input click
  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  // Handle Extraction request
  const extractInvoiceData = async () => {
    if (!file) return;

    setIsLoading(true);
    setError(null);
    setExtractedData(null);
    setExportMessage(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not read invoice. Please ensure the image is clear and try again.");
      }

      setExtractedData(data);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Could not read invoice. Please ensure the image is clear and try again.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle export to Google Sheets
  const exportToSheets = async () => {
    if (!extractedData) return;

    setIsExporting(true);
    setExportMessage(null);

    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ invoice: extractedData }),
      });

      const data = await response.json();

      if (response.status === 400 && data.isConfigured === false) {
        // Not configured
        setConfigDetails(data.details);
        setShowConfigModal(true);
        setExportMessage({
          text: "Google Sheets is not configured. Click Details to learn how.",
          type: "info"
        });
      } else if (!response.ok) {
        throw new Error(data.error || "Failed to export data to Google Sheets.");
      } else {
        setExportMessage({
          text: `Appended row successfully! ${data.updatedRange ? `(Range: ${data.updatedRange})` : ""}`,
          type: "success"
        });
      }
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Could not export data. Please verify service account credentials.";
      setExportMessage({
        text: msg,
        type: "error"
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Reset page
  const tryAnotherInvoice = () => {
    removeFile();
    setExtractedData(null);
    setExportMessage(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16 font-sans">
      {/* Background decoration elements */}
      <div className="absolute top-0 left-0 right-0 h-[280px] bg-gradient-to-b from-slate-200/50 to-transparent -z-10" />

      {/* Main Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Section */}
        <header className="pt-10 pb-8 text-center animate-fade-in">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-4 text-xs font-semibold text-orange-600 border border-orange-200 rounded-full bg-orange-50 animate-pulse-ring">
            <Sparkles className="w-3.5 h-3.5" /> Powered by Gemini AI
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-[#1e3a5f] sm:text-5xl">
            Invoice AI Processor
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-500 max-w-lg mx-auto">
            Upload any invoice image or PDF to instantly parse fields and export them to your Google Sheet spreadsheet.
          </p>
        </header>

        {/* Action Panel */}
        <main className="space-y-6">
          {!extractedData && !isLoading && (
            <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6 sm:p-8 animate-fade-in">
              {/* Drag and Drop Zone */}
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={!file ? onButtonClick : undefined}
                className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  !file ? "cursor-pointer" : ""
                } ${
                  dragActive
                    ? "border-orange-500 bg-orange-50/50"
                    : "border-slate-300 hover:border-slate-400 bg-slate-50/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                />

                {!file ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-white shadow-sm rounded-full inline-flex items-center justify-center text-slate-400 border border-slate-100">
                      <Upload className="w-8 h-8 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-700">
                        Drag & drop your invoice here, or{" "}
                        <span className="text-[#f97316] font-bold hover:underline">browse</span>
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Supports PDF, PNG, JPG, and JPEG files (up to 10MB)
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full flex flex-col items-center justify-between gap-4 sm:flex-row sm:text-left">
                    <div className="flex items-center gap-4 text-left">
                      <div className="p-3 bg-slate-100 text-slate-600 rounded-lg">
                        <FileText className="w-8 h-8 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800 line-clamp-1">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 font-medium">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFile();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Error Banner */}
              {error && (
                <div className="mt-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg text-sm text-red-800 animate-fade-in">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span className="font-semibold">{error}</span>
                  </div>
                </div>
              )}

              {/* Extract Button */}
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={extractInvoiceData}
                  disabled={!file}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 font-semibold rounded-lg shadow transition-all ${
                    file
                      ? "bg-[#1e3a5f] hover:bg-[#2b5284] text-white cursor-pointer active:scale-98"
                      : "bg-slate-200 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  <Cpu className="w-4 h-4" /> Extract Data
                </button>
              </div>
            </div>
          )}

          {/* Loading state */}
          {isLoading && (
            <div className="bg-white rounded-xl shadow-md border border-slate-100 p-12 text-center animate-fade-in flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center mb-4">
                <div className="w-12 h-12 border-4 border-slate-200 border-t-orange-500 rounded-full animate-spin"></div>
                <Cpu className="w-5 h-5 absolute text-[#1e3a5f] animate-pulse" />
              </div>
              <p className="text-slate-800 font-semibold text-lg">AI is reading your invoice...</p>
              <p className="text-slate-400 text-sm mt-1 max-w-xs">
                Analyzing layout structures, identifying vendor details, line items, and totals.
              </p>
            </div>
          )}

          {/* Results Section */}
          {extractedData && (
            <div className="space-y-6 animate-fade-in">
              {/* Status & Quick Action Bar */}
              <div className="flex flex-col gap-4 bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-slate-100 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-green-50 rounded-full border border-green-200">
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Extraction Complete</h3>
                    <p className="text-xs text-slate-400 font-medium">Verify details below before exporting</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={exportToSheets}
                    disabled={isExporting}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-bold bg-[#f97316] hover:bg-[#ea580c] text-white rounded-lg shadow-sm transition-all disabled:opacity-50"
                  >
                    {isExporting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Exporting...
                      </>
                    ) : (
                      <>
                        <FileSpreadsheet className="w-4 h-4" /> Export to Google Sheets
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={tryAnotherInvoice}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold bg-white hover:bg-slate-50 text-[#1e3a5f] border border-slate-200 rounded-lg shadow-sm transition-all"
                  >
                    <RefreshCw className="w-4 h-4" /> Try Another
                  </button>
                </div>
              </div>

              {/* Toast Messages for Sheet Export */}
              {exportMessage && (
                <div
                  className={`p-4 rounded-lg text-sm border animate-fade-in flex items-center justify-between ${
                    exportMessage.type === "success"
                      ? "bg-green-50 border-green-200 text-green-800"
                      : exportMessage.type === "info"
                      ? "bg-blue-50 border-blue-200 text-blue-800"
                      : "bg-red-50 border-red-200 text-red-800"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {exportMessage.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                    ) : exportMessage.type === "info" ? (
                      <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                    )}
                    <span className="font-semibold">{exportMessage.text}</span>
                  </div>
                  {exportMessage.type === "info" && (
                    <button
                      onClick={() => setShowConfigModal(true)}
                      className="text-xs font-bold underline hover:text-blue-950 flex items-center gap-0.5"
                    >
                      Setup Guide <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Section 1: Invoice Summary */}
              <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                  <h3 className="text-base font-extrabold text-[#1e3a5f] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-orange-500" /> Invoice Summary
                  </h3>
                </div>
                <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Vendor Name
                    </span>
                    <span className="text-sm font-bold text-slate-800">
                      {formatValue(extractedData.vendor_name)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Invoice Number
                    </span>
                    <span className="text-sm font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {formatValue(extractedData.invoice_number)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Invoice Date
                    </span>
                    <span className="text-sm font-medium text-slate-700">
                      {formatValue(extractedData.invoice_date)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Due Date
                    </span>
                    <span className="text-sm font-medium text-slate-700">
                      {formatValue(extractedData.due_date)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Currency
                    </span>
                    <span className="text-sm font-semibold text-slate-600 uppercase">
                      {formatValue(extractedData.currency)}
                    </span>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Grand Total
                    </span>
                    <span className="text-2xl font-black text-orange-600">
                      {formatValue(extractedData.grand_total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2: Line Items */}
              <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-[#1e3a5f] flex items-center gap-2">
                    <Table className="w-4 h-4 text-orange-500" /> Line Items
                  </h3>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
                    {extractedData.line_items?.length || 0} items
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-left">
                    <thead>
                      <tr className="bg-slate-50/75 border-b border-slate-100">
                        <th className="px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                          Description
                        </th>
                        <th className="px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 text-center w-24">
                          Quantity
                        </th>
                        <th className="px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 text-right w-36">
                          Unit Price
                        </th>
                        <th className="px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 text-right w-36">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {extractedData.line_items && extractedData.line_items.length > 0 ? (
                        extractedData.line_items.map((item, index) => (
                          <tr key={index} className="hover:bg-slate-50/20 transition-colors">
                            <td className="px-6 py-4 text-sm font-semibold text-slate-800">
                              {formatValue(item.description)}
                            </td>
                            <td className="px-6 py-4 text-sm font-medium text-slate-600 text-center">
                              {formatValue(item.quantity)}
                            </td>
                            <td className="px-6 py-4 text-sm font-medium text-slate-600 text-right">
                              {formatValue(item.unit_price)}
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-slate-800 text-right">
                              {formatValue(item.total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-6 py-8 text-center text-sm text-slate-400">
                            No line items found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 3: Full Details */}
              <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                  <h3 className="text-base font-extrabold text-[#1e3a5f] flex items-center gap-2">
                    <Info className="w-4 h-4 text-orange-500" /> Full Details
                  </h3>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  
                  {/* Left Column: Vendor & Billing */}
                  <div className="space-y-5">
                    <h4 className="text-sm font-black uppercase text-slate-400 border-b border-slate-100 pb-1.5">
                      Contact & Billing
                    </h4>
                    
                    <div className="flex gap-3 text-sm">
                      <MapPin className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="block font-bold text-slate-700">Vendor Address</span>
                        <span className="text-slate-500 leading-relaxed">
                          {formatValue(extractedData.vendor_address)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3 text-sm">
                      <Mail className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="block font-bold text-slate-700">Vendor Email</span>
                        <span className="text-slate-500">
                          {formatValue(extractedData.vendor_email)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3 text-sm">
                      <Phone className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="block font-bold text-slate-700">Vendor Phone</span>
                        <span className="text-slate-500">
                          {formatValue(extractedData.vendor_phone)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3 text-sm pt-2">
                      <User className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="block font-bold text-slate-700">Bill To Name</span>
                        <span className="text-slate-800 font-semibold">
                          {formatValue(extractedData.bill_to_name)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3 text-sm">
                      <MapPin className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="block font-bold text-slate-700">Bill To Address</span>
                        <span className="text-slate-500 leading-relaxed">
                          {formatValue(extractedData.bill_to_address)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Financial breakdown & Meta */}
                  <div className="space-y-5">
                    <h4 className="text-sm font-black uppercase text-slate-400 border-b border-slate-100 pb-1.5">
                      Financial Breakdown
                    </h4>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="block font-semibold text-slate-400">Subtotal</span>
                        <span className="font-bold text-slate-800">{formatValue(extractedData.subtotal)}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-slate-400">Discount</span>
                        <span className="font-bold text-slate-800">{formatValue(extractedData.discount)}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-slate-400">Tax Rate</span>
                        <span className="font-bold text-slate-800">{formatValue(extractedData.tax_rate)}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-slate-400">Tax Amount</span>
                        <span className="font-bold text-slate-800">{formatValue(extractedData.tax_amount)}</span>
                      </div>
                    </div>

                    <h4 className="text-sm font-black uppercase text-slate-400 border-b border-slate-100 pt-2 pb-1.5">
                      Terms & Remarks
                    </h4>

                    <div className="text-sm">
                      <span className="block font-bold text-slate-700">Payment Terms</span>
                      <span className="text-slate-600 block mt-0.5">
                        {formatValue(extractedData.payment_terms)}
                      </span>
                    </div>

                    <div className="text-sm">
                      <span className="block font-bold text-slate-700">Notes</span>
                      <p className="text-slate-500 mt-1 whitespace-pre-line leading-relaxed text-xs">
                        {formatValue(extractedData.notes)}
                      </p>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Config Instructions Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-100">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-orange-500" /> Google Sheets Setup Guide
              </h3>
              <button
                onClick={() => setShowConfigModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>
            
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-sm text-slate-600 leading-relaxed">
              <p className="font-medium text-slate-800">
                To export invoice details directly to your spreadsheet from our server backend, follow these 3 steps:
              </p>
              
              <ol className="list-decimal pl-5 space-y-3 font-medium">
                <li>
                  <span className="text-slate-800">Create a Google Spreadsheet</span>:
                  <p className="font-normal text-xs text-slate-500 mt-0.5">
                    Create a new sheet, and note its **Spreadsheet ID** from the URL:
                    `https://docs.google.com/spreadsheets/d/`**SPREADSHEET_ID**`/edit`
                  </p>
                </li>
                <li>
                  <span className="text-slate-800">Share with Service Account Client Email</span>:
                  <p className="font-normal text-xs text-slate-500 mt-0.5">
                    Create a Google Service Account in the Google Cloud Console, download the JSON key file, and share your spreadsheet with the service account email (give it **Editor** permissions).
                  </p>
                </li>
                <li>
                  <span className="text-slate-800">Set Environment Variables</span>:
                  <p className="font-normal text-xs text-slate-500 mt-0.5">
                    Add the following credentials to your `.env.local` file:
                  </p>
                  <pre className="bg-slate-50 p-2.5 rounded border border-slate-200 text-xs font-mono overflow-x-auto text-[#1e3a5f] mt-1 select-all">
{`GOOGLE_SHEETS_ID=your_spreadsheet_id
GOOGLE_CLIENT_EMAIL=your_service_account_email
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"`}
                  </pre>
                </li>
              </ol>

              <div className="bg-orange-50/50 border border-orange-100 rounded-lg p-3 text-xs text-orange-800 mt-4">
                <p className="font-bold flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-orange-600" /> System Message
                </p>
                <p className="mt-1">
                  {configDetails || "Service account environment variables are not configured."}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 bg-[#1e3a5f] hover:bg-[#2b5284] text-white font-bold rounded-lg transition-colors text-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
