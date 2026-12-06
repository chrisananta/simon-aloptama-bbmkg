import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { AloptamaDevice, YearlyScoreMap } from '../../shared/types';
import { apiClient } from '../../shared/api';
import { CATEGORY_DEFS, categoryPercentsForMonth } from '../../shared/utils/slaOlaCategory';
import { useCarousel } from './useCarousel';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

// Cache sementara (per sesi browser) agar kembali ke Dashboard tidak menunggu lagi.
const CACHE_TTL_MS = 60_000;
const summaryCache = new Map<string, { data: YearlyScoreMap; at: number }>();

interface KondisiAloptamaSectionProps {
  devices: AloptamaDevice[];
  /** Dipanggil saat "Lihat Semuanya" diklik (mis. pindah ke halaman SLA & OLA). */
  onViewAll?: () => void;
}

const fmt = (v: number) => `${v.toFixed(1).replace('.', ',')}%`;

/**
 * "Kondisi Aloptama": kartu SLA & OLA per kategori peralatan untuk BULAN BERJALAN.
 * Angkanya memakai rumus yang sama dengan tabel "Rekapitulasi, Kondisi & Analisa SLA OLA"
 * (helper bersama di shared/utils/slaOlaCategory.ts), jadi selalu konsisten.
 */
export const KondisiAloptamaSection: React.FC<KondisiAloptamaSectionProps> = ({ devices, onViewAll }) => {
  const now = new Date();
  const monthIdx = now.getMonth();
  const year = now.getFullYear();

  const cacheKey = `${year}-${monthIdx + 1}`;
  const cached = summaryCache.get(cacheKey);
  const [scores, setScores] = useState<YearlyScoreMap>(() => cached?.data ?? {});
  // Kalau ada cache, kartu langsung tampil; data baru tetap diambil di belakang layar.
  const [isLoading, setIsLoading] = useState(!cached);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const hit = summaryCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      setScores(hit.data);
      setIsLoading(false);
      return;
    }
    // Hanya bulan berjalan yang diminta (bukan satu tahun penuh) supaya cepat.
    apiClient.slaOlaSummary.fetch(year, monthIdx + 1).then((result) => {
      if (cancelled) return;
      if (result === null) {
        if (!hit) {
          setScores({});
          setLoadFailed(true);
        }
      } else {
        summaryCache.set(cacheKey, { data: result, at: Date.now() });
        setScores(result);
        setLoadFailed(false);
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, year, monthIdx]);

  const cards = useMemo(() => {
    const rows = categoryPercentsForMonth(devices, scores, monthIdx + 1, Number(year));
    return CATEGORY_DEFS.map((cat, i) => ({ key: cat.key, name: cat.key, ...rows[i] }))
      // Kategori yang belum punya alat terdaftar tidak ditampilkan.
      .filter((c) => c.jumlahLokasi > 0);
  }, [devices, scores, monthIdx]);

  // Carousel: geser dengan swipe/scroll atau tombol panah, seperti bmkg.go.id
  const { trackRef, canPrev, canNext, updateArrows, slide } = useCarousel([cards.length, isLoading]);

  // Auto-slide: geser satu kartu setiap 3 detik, kembali ke awal setelah sampai ujung.
  // Berhenti sementara saat kursor di atas kartu / jari menyentuh layar.
  const pausedRef = useRef(false);
  useEffect(() => {
    if (isLoading || cards.length === 0) return;
    const id = window.setInterval(() => {
      const el = trackRef.current;
      if (!el || pausedRef.current) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return; // semua kartu sudah muat, tidak perlu geser
      if (el.scrollLeft >= maxScroll - 4) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
        return;
      }
      const first = el.children[0] as HTMLElement | undefined;
      const second = el.children[1] as HTMLElement | undefined;
      const step = first && second ? second.offsetLeft - first.offsetLeft : el.clientWidth * 0.8;
      el.scrollTo({ left: Math.min(el.scrollLeft + step, maxScroll), behavior: 'smooth' });
    }, 3000);
    return () => window.clearInterval(id);
  }, [isLoading, cards.length, trackRef]);

  const arrowClass =
    'hidden sm:flex absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 items-center justify-center rounded-full bg-white border border-slate-200 shadow-md text-slate-700 hover:bg-slate-50 disabled:opacity-0 disabled:pointer-events-none transition';

  return (
    <section className="pt-6 sm:pt-8 lg:pt-8">
      <div className="mb-6 sm:mb-10">
        {/* Judul dan "Lihat Semuanya" satu baris*/}
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
            Kondisi Aloptama
          </h2>
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0052CC] hover:underline"
            >
              Lihat Semuanya <ArrowRight size={16} />
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          Rata-rata SLA &amp; OLA bulan {MONTH_NAMES[monthIdx]} {year}
        </p>
      </div>

      {loadFailed ? (
        <div className="rounded-2xl border border-amber-200/60 bg-amber-50/50 text-amber-800/80 text-xs sm:text-sm font-medium px-4 py-5">
          Data SLA &amp; OLA bulan ini gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            aria-label="Geser ke kiri"
            onClick={() => slide(-1)}
            disabled={!canPrev}
            className={`${arrowClass} -left-4`}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Geser ke kanan"
            onClick={() => slide(1)}
            disabled={!canNext}
            className={`${arrowClass} -right-4`}
          >
            <ChevronRight size={18} />
          </button>

          <div
            ref={trackRef}
            onScroll={updateArrows}
            onMouseEnter={() => { pausedRef.current = true; }}
            onMouseLeave={() => { pausedRef.current = false; }}
            onTouchStart={() => { pausedRef.current = true; }}
            onTouchEnd={() => { window.setTimeout(() => { pausedRef.current = false; }, 3000); }}
            className="flex gap-3 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="snap-start shrink-0 w-[70%] sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-5rem)/5)] h-[170px] rounded-2xl border border-slate-200 bg-slate-100 animate-pulse"
                  />
                ))
              : cards.map((c) => (
                  <div
                    key={c.key}
                    className="snap-start shrink-0 w-[70%] sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-5rem)/5)] rounded-2xl border border-slate-200 bg-gradient-to-b from-indigo-50/70 via-white to-white shadow-sm px-3 xl:px-4 py-5 sm:py-6 flex flex-col items-center text-center"
                  >
                    <h3 className="font-heading text-sm sm:text-base font-bold text-black leading-snug min-h-[2.5rem] flex items-center">
                      {c.name}
                    </h3>

                    <div className="mt-4 w-full grid grid-cols-2 gap-1 xl:gap-2">
                      <div className="min-w-0">
                        <div className="font-heading text-xl sm:text-2xl lg:text-lg xl:text-xl 2xl:text-2xl font-semibold text-black whitespace-nowrap tabular-nums">
                          {fmt(c.sla)}
                        </div>
                        <div className="mt-1 text-[10px] sm:text-xs font-bold text-slate-500 tracking-wide">SLA</div>
                      </div>
                      <div className="min-w-0 border-l border-slate-200">
                        <div className="font-heading text-xl sm:text-2xl lg:text-lg xl:text-xl 2xl:text-2xl font-semibold text-black whitespace-nowrap tabular-nums">
                          {fmt(c.ola)}
                        </div>
                        <div className="mt-1 text-[10px] sm:text-xs font-bold text-slate-500 tracking-wide">OLA</div>
                      </div>
                    </div>
                  </div>
                ))}
          </div>
        </div>
      )}
    </section>
  );
};