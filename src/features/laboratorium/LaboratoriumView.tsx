import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { LABORATORIUM_FORMS, type LaboratoriumForm } from './laboratoriumForms';
import { FormDocumentPage } from './FormDocumentPage';
import { PermohonanPerbaikanPage } from './permohonan/PermohonanPerbaikanPage';
import { DaftarPeralatanTab } from './peralatan/DaftarPeralatanTab';
import { DaftarKlasifikasiPage } from './klasifikasi/DaftarKlasifikasiPage';
import { useAuth } from '../auth/AuthContext';

interface FormCardProps {
  form: LaboratoriumForm;
  onOpen: (form: LaboratoriumForm) => void;
}

const FormCard: React.FC<FormCardProps> = ({ form, onOpen }) => {
  const Icon = form.icon;
  return (
    <button
      type="button"
      onClick={() => onOpen(form)}
      disabled={!form.ready}
      title={form.ready ? form.title : `${form.title} (segera tersedia)`}
      className="group flex flex-col items-center text-center gap-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 transition-colors enabled:hover:border-[#0052CC] enabled:hover:bg-blue-50/40 enabled:cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-[#0052CC]"
    >
      <span className="flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-50 text-[#0052CC] group-disabled:bg-slate-100 group-disabled:text-slate-400">
        <Icon size={28} strokeWidth={1.75} />
      </span>
      <span className="text-sm font-bold text-slate-900 break-words">{form.code}</span>
      <span className="text-xs text-slate-500 leading-snug">{form.title}</span>
      {!form.ready && (
        <span className="text-[10px] font-semibold text-slate-400">Segera tersedia</span>
      )}
    </button>
  );
};

export const LaboratoriumView: React.FC = () => {
  // Halaman tiap formulir ditambahkan bertahap; yang belum siap tidak bisa dibuka.
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [tab, setTab] = useState<'formulir' | 'peralatan'>('formulir');
  const { user } = useAuth();
  const canEditPeralatan = user?.role === 'ADMIN_INSKAL' || user?.role === 'SUPER_ADMIN';
  const handleOpen = (form: LaboratoriumForm) => setSelectedCode(form.code);
  const selectedForm = LABORATORIUM_FORMS.find((f) => f.code === selectedCode && (f.document || f.page));

  if (selectedForm?.page === 'permohonan-perbaikan') {
    return <PermohonanPerbaikanPage form={selectedForm} onBack={() => setSelectedCode(null)} />;
  }
  if (selectedForm?.page === 'daftar-klasifikasi') {
    return <DaftarKlasifikasiPage form={selectedForm} onBack={() => setSelectedCode(null)} />;
  }
  if (selectedForm?.document) {
    return <FormDocumentPage form={selectedForm} onBack={() => setSelectedCode(null)} />;
  }

  const rowF = LABORATORIUM_FORMS.filter((f) => f.group === 'F');
  const rowIka = LABORATORIUM_FORMS.filter((f) => f.group === 'IKA');

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FlaskConical size={20} className="text-[#0052CC]" /> Laboratorium
        </h2>
        <p className="text-xs text-slate-500 mt-1">Rekaman formulir petugas pengendali peralatan.</p>
      </div>

      <div role="tablist" className="flex gap-2">
        {([['formulir', 'Rekaman Formulir'], ['peralatan', 'Daftar Peralatan']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${tab === key ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-200 hover:border-[#0052CC]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'peralatan' ? (
        <DaftarPeralatanTab canEdit={canEditPeralatan} />
      ) : (
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-10">
        <h3 className="text-xl md:text-2xl font-bold text-slate-900 text-center mb-8 md:mb-10">
          Rekaman Formulir Petugas Pengendali Peralatan
        </h3>

        <div className="space-y-4 max-w-6xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {rowF.map((f) => (
              <FormCard key={f.code} form={f} onOpen={handleOpen} />
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:px-[4%]">
            {rowIka.map((f) => (
              <FormCard key={f.code} form={f} onOpen={handleOpen} />
            ))}
          </div>
        </div>
      </section>
      )}
    </div>
  );
};