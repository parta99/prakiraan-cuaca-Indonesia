import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Loader2, MapPin, Search, X } from 'lucide-react';
import type { WilayahItem } from '../types/bmkg';

interface RegionSelectorModalProps {
  open: boolean;
  currentAdm4: string;
  onClose: () => void;
  onSelectAdm4: (adm4: string, label?: string) => void;
}

const ADM4_RE = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;

export function RegionSelectorModal({
  open,
  currentAdm4,
  onClose,
  onSelectAdm4,
}: RegionSelectorModalProps) {
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [villages, setVillages] = useState<WilayahItem[]>([]);

  const [selectedProv, setSelectedProv] = useState<WilayahItem | null>(null);
  const [selectedRegency, setSelectedRegency] = useState<WilayahItem | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<WilayahItem | null>(null);

  const [loadingLevel, setLoadingLevel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [directCode, setDirectCode] = useState(currentAdm4);

  useEffect(() => {
    if (!open) return;
    setDirectCode(currentAdm4);
    if (provinces.length > 0) return;

    let cancelled = false;
    setLoadingLevel('provinces');
    setError(null);

    fetch('/api/wilayah/provinces')
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.error) throw new Error(json.error);
        setProvinces(json.data || []);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || 'Gagal memuat daftar provinsi');
      })
      .finally(() => {
        if (!cancelled) setLoadingLevel(null);
      });

    return () => {
      cancelled = true;
    };
  }, [open, currentAdm4, provinces.length]);

  const activeItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = selectedDistrict
      ? villages
      : selectedRegency
        ? districts
        : selectedProv
          ? regencies
          : provinces;

    if (!q) return list;
    return list.filter(
      (item) => item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q)
    );
  }, [filterText, provinces, regencies, districts, villages, selectedProv, selectedRegency, selectedDistrict]);

  async function pickProvince(item: WilayahItem) {
    setSelectedProv(item);
    setSelectedRegency(null);
    setSelectedDistrict(null);
    setVillages([]);
    setFilterText('');
    setLoadingLevel('regencies');
    setError(null);
    try {
      const res = await fetch(`/api/wilayah/regencies/${encodeURIComponent(item.code)}`);
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal memuat kab/kota');
      setRegencies(json.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kab/kota');
    } finally {
      setLoadingLevel(null);
    }
  }

  async function pickRegency(item: WilayahItem) {
    setSelectedRegency(item);
    setSelectedDistrict(null);
    setVillages([]);
    setFilterText('');
    setLoadingLevel('districts');
    setError(null);
    try {
      const res = await fetch(`/api/wilayah/districts/${encodeURIComponent(item.code)}`);
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal memuat kecamatan');
      setDistricts(json.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kecamatan');
    } finally {
      setLoadingLevel(null);
    }
  }

  async function pickDistrict(item: WilayahItem) {
    setSelectedDistrict(item);
    setFilterText('');
    setLoadingLevel('villages');
    setError(null);
    try {
      const res = await fetch(`/api/wilayah/villages/${encodeURIComponent(item.code)}`);
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal memuat kelurahan/desa');
      setVillages(json.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kelurahan/desa');
    } finally {
      setLoadingLevel(null);
    }
  }

  function handleItemClick(item: WilayahItem) {
    if (!selectedProv) {
      void pickProvince(item);
    } else if (!selectedRegency) {
      void pickRegency(item);
    } else if (!selectedDistrict) {
      void pickDistrict(item);
    } else {
      onSelectAdm4(item.code, item.name);
      onClose();
    }
  }

  function handleDirectSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = directCode.trim();
    if (!ADM4_RE.test(cleaned)) {
      setError('Format kode adm4 harus 10 digit bertitik, contoh: 31.71.03.1001');
      return;
    }
    onSelectAdm4(cleaned);
    onClose();
  }

  if (!open) return null;

  const currentStepTitle = selectedDistrict
    ? '4. Pilih Kelurahan / Desa'
    : selectedRegency
      ? '3. Pilih Kecamatan'
      : selectedProv
        ? '2. Pilih Kabupaten / Kota'
        : '1. Pilih Provinsi';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="region-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="region-modal-title" className="modal-title">
              Pilih Wilayah Indonesia (Kode ADM4 BMKG)
            </h2>
            <p className="modal-subtitle">
              Jelajahi seluruh Provinsi hingga Kelurahan/Desa, atau masukkan kode wilayah langsung.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup pemilih wilayah"
          >
            <X size={18} />
          </button>
        </div>

        <form className="direct-code-form" onSubmit={handleDirectSubmit}>
          <label htmlFor="adm4-input" className="sr-only">
            Kode Wilayah ADM4
          </label>
          <input
            id="adm4-input"
            type="text"
            value={directCode}
            onChange={(e) => setDirectCode(e.target.value)}
            placeholder="Kode ADM4 langsung (cth: 31.71.03.1001)"
            className="text-input mono"
          />
          <button type="submit" className="btn-primary">
            Gunakan Kode
          </button>
        </form>

        <div className="breadcrumb-bar" aria-label="Navigasi tingkat wilayah">
          <button
            type="button"
            className={`crumb-btn ${!selectedProv ? 'is-current' : ''}`}
            onClick={() => {
              setSelectedProv(null);
              setSelectedRegency(null);
              setSelectedDistrict(null);
              setFilterText('');
            }}
          >
            Indonesia
          </button>
          {selectedProv && (
            <>
              <ChevronRight size={14} className="crumb-sep" />
              <button
                type="button"
                className={`crumb-btn ${selectedProv && !selectedRegency ? 'is-current' : ''}`}
                onClick={() => {
                  setSelectedRegency(null);
                  setSelectedDistrict(null);
                  setFilterText('');
                }}
              >
                {selectedProv.name}
              </button>
            </>
          )}
          {selectedRegency && (
            <>
              <ChevronRight size={14} className="crumb-sep" />
              <button
                type="button"
                className={`crumb-btn ${selectedRegency && !selectedDistrict ? 'is-current' : ''}`}
                onClick={() => {
                  setSelectedDistrict(null);
                  setFilterText('');
                }}
              >
                {selectedRegency.name}
              </button>
            </>
          )}
          {selectedDistrict && (
            <>
              <ChevronRight size={14} className="crumb-sep" />
              <span className="crumb-btn is-current">{selectedDistrict.name}</span>
            </>
          )}
        </div>

        <div className="modal-search-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={`Cari di ${currentStepTitle.replace(/^\d+\.\s*/, '')}...`}
              className="text-input with-icon"
            />
          </div>
          <span className="step-pill">{currentStepTitle}</span>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="region-list" role="listbox" aria-label={currentStepTitle}>
          {loadingLevel ? (
            <div className="list-loading">
              <Loader2 size={22} className="spin" />
              <span>Memuat daftar wilayah...</span>
            </div>
          ) : activeItems.length === 0 ? (
            <div className="empty-inline">Tidak ada wilayah yang cocok dengan pencarian.</div>
          ) : (
            activeItems.map((item) => {
              const isLeaf = Boolean(selectedDistrict);
              const isActive = item.code === currentAdm4;
              return (
                <button
                  key={item.code}
                  type="button"
                  className={`region-item ${isActive ? 'is-selected' : ''}`}
                  onClick={() => handleItemClick(item)}
                >
                  <div className="region-item-main">
                    <MapPin size={15} className="region-pin" />
                    <span className="region-name">{item.name}</span>
                  </div>
                  <div className="region-item-right">
                    <span className="region-code mono">{item.code}</span>
                    {isLeaf ? (
                      isActive ? <Check size={16} className="text-accent" /> : null
                    ) : (
                      <ChevronRight size={16} className="text-muted" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
