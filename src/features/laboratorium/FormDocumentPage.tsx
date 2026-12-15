import React, { useRef } from 'react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import type { LaboratoriumForm } from './laboratoriumForms';

interface FormDocumentPageProps {
  form: LaboratoriumForm;
  onBack: () => void;
}

/**
 * Halaman satu formulir: menampilkan dokumen formulir, sedangkan tombol
 * Download/Print memakai berkas "download" (mis. lembar label siap cetak).
 */
export const FormDocumentPage: React.FC<FormDocumentPageProps> = ({ form, onBack }) => {
  const doc = form.document;
  const printFrameRef = useRef<HTMLIFrameElement>(null);

  if (!doc) return null;

  const handlePrint = () => {
    const frame = printFrameRef.current;
    try {
      if (!frame?.contentWindow) throw new Error('Frame cetak belum siap');
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      // Cadangan: buka PDF di tab baru, pengguna bisa mencetak dari sana.
      window.open(doc.printPdf, '_blank', 'noopener');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke daftar formulir"
            className="mt-0.5 p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {form.code} · {form.title}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Download dan Print memakai lembar label siap cetak.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={doc.downloadDocx}
            download={doc.downloadName}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0052CC] hover:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
          >
            <Download size={16} /> Download
          </a>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl cursor-pointer"
          >
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 md:p-8 overflow-x-auto">
        <img
          src={doc.preview}
          alt={`Dokumen ${form.code} ${form.title}`}
          className="mx-auto w-full max-w-3xl bg-white shadow-md"
        />
      </div>

      {/* Frame tersembunyi: berkas yang dicetak adalah PDF lembar label, bukan pratinjau di atas. */}
      <iframe
        ref={printFrameRef}
        src={doc.printPdf}
        title={`Berkas cetak ${form.code}`}
        className="fixed w-0 h-0 border-0 opacity-0 pointer-events-none"
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
};