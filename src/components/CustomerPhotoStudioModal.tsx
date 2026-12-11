import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Columns2,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCircle2,
  X,
  Calendar,
} from 'lucide-react';
import type { Customer, CustomerPhoto, CustomerPhotoType } from '../types';
import { compressImageFileToDataUrl } from '../utils/imageCompress';

interface CustomerPhotoStudioModalProps {
  customer: Customer;
  photos: CustomerPhoto[];
  onClose: () => void;
  onAddPhoto: (
    data: Omit<CustomerPhoto, 'id' | 'created_at'>,
    replaceExistingType?: boolean
  ) => void;
  onDeletePhoto: (photoId: string) => void;
}

function daysBetween(startIso?: string, endIso?: string): number | null {
  if (!startIso || !endIso) return null;
  const a = Date.parse(startIso);
  const b = Date.parse(endIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

export const CustomerPhotoStudioModal: React.FC<CustomerPhotoStudioModalProps> = ({
  customer,
  photos,
  onClose,
  onAddPhoto,
  onDeletePhoto,
}) => {
  const [tab, setTab] = useState<'compare' | 'profile' | 'before' | 'after'>('compare');
  const [compareMode, setCompareMode] = useState<'side' | 'slider'>('side');
  const [sliderPct, setSliderPct] = useState(50);

  const today = new Date().toISOString().slice(0, 10);
  const [beforeDate, setBeforeDate] = useState(customer.program_start_date?.slice(0, 10) || today);
  const [beforeCaption, setBeforeCaption] = useState('Day 1 Baseline');
  const [afterDate, setAfterDate] = useState(today);
  const [afterCaption, setAfterCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const profileInputRef = useRef<HTMLInputElement | null>(null);
  const beforeInputRef = useRef<HTMLInputElement | null>(null);
  const afterInputRef = useRef<HTMLInputElement | null>(null);

  const customerPhotos = useMemo(
    () => photos.filter((p) => p.customer_id === customer.id),
    [photos, customer.id]
  );

  const profilePhoto = useMemo(
    () => customerPhotos.find((p) => p.photo_type === 'profile') || null,
    [customerPhotos]
  );

  const beforePhoto = useMemo(
    () => customerPhotos.find((p) => p.photo_type === 'before') || null,
    [customerPhotos]
  );

  const afterPhotos = useMemo(
    () =>
      customerPhotos
        .filter((p) => p.photo_type === 'after')
        .sort(
          (a, b) =>
            b.captured_date.localeCompare(a.captured_date) ||
            b.created_at.localeCompare(a.created_at)
        ),
    [customerPhotos]
  );

  const [selectedAfterId, setSelectedAfterId] = useState<string>('');
  const activeAfterPhoto = useMemo(() => {
    if (selectedAfterId) {
      const found = afterPhotos.find((p) => p.id === selectedAfterId);
      if (found) return found;
    }
    return afterPhotos[0] || null;
  }, [afterPhotos, selectedAfterId]);

  const elapsedDays = daysBetween(beforePhoto?.captured_date, activeAfterPhoto?.captured_date);

  const handleUpload = async (
    file: File | undefined,
    photoType: CustomerPhotoType,
    capturedDate: string,
    caption: string
  ) => {
    if (!file) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const maxDim = photoType === 'profile' ? 420 : 640;
      const compressed = await compressImageFileToDataUrl(file, maxDim, 0.78);
      const replaceExisting = photoType === 'profile' || photoType === 'before';
      onAddPhoto(
        {
          customer_id: customer.id,
          photo_type: photoType,
          captured_date: capturedDate || today,
          caption: caption.trim(),
          image_data: compressed,
        },
        replaceExisting
      );
      if (photoType === 'after') {
        setAfterCaption('');
        setNotice(`Saved After picture for ${capturedDate || today}.`);
      } else if (photoType === 'before') {
        setNotice('Saved Body Before baseline picture.');
      } else {
        setNotice('Updated customer profile / desktop picture.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process selected image.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-inner-page text-deep-forest border border-soft-border shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-soft-border">
          <div className="flex items-center gap-3 min-w-0">
            {profilePhoto ? (
              <img
                src={profilePhoto.image_data}
                alt={customer.name}
                className="w-10 h-10 rounded-full object-cover border border-sage-pine shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-botanical-cream border border-soft-border flex items-center justify-center text-sm font-extrabold text-rich-moss shrink-0">
                {customer.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-deep-forest truncate">
                Photo Studio · {customer.name}
              </h3>
              <p className="text-xs text-muted-text truncate">
                Profile picture, Before picture &amp; After picture comparison
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-text hover:bg-inner-page hover:text-deep-forest cursor-pointer"
            aria-label="Close photo studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 pb-2 bg-white/80 border-b border-soft-border flex flex-wrap items-center gap-1.5">
          {(
            [
              ['compare', 'Before vs. After Compare'],
              ['profile', 'Desktop / Profile Picture'],
              ['before', 'Body Before Picture'],
              ['after', `After Picture (${afterPhotos.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError('');
                setNotice('');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-rich-moss text-light-text'
                  : 'bg-inner-page text-muted-text hover:text-deep-forest hover:bg-botanical-cream'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-attn-coral bg-attn-coral/10 px-3.5 py-2.5 text-xs font-medium text-deep-forest">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-sage-pine bg-botanical-cream/80 px-3.5 py-2.5 text-xs font-semibold text-deep-forest flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* TAB 1: BEFORE VS AFTER COMPARE */}
          {tab === 'compare' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-deep-forest">
                    Transformation Comparison
                  </h4>
                  <p className="text-xs text-muted-text">
                    {beforePhoto && activeAfterPhoto
                      ? `Comparing Before (${beforePhoto.captured_date}) against After (${activeAfterPhoto.captured_date})${
                          elapsedDays != null && elapsedDays >= 0
                            ? ` · Day ${elapsedDays}`
                            : ''
                        }`
                      : 'Upload both a Body Before picture and at least one After picture to compare side-by-side or with an interactive slider.'}
                  </p>
                </div>

                {beforePhoto && activeAfterPhoto && (
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-soft-border">
                    <button
                      type="button"
                      onClick={() => setCompareMode('side')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        compareMode === 'side'
                          ? 'bg-rich-moss text-light-text'
                          : 'text-muted-text hover:text-deep-forest'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      Side-by-Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareMode('slider')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        compareMode === 'slider'
                          ? 'bg-rich-moss text-light-text'
                          : 'text-muted-text hover:text-deep-forest'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Split Slider
                    </button>
                  </div>
                )}
              </div>

              {beforePhoto && activeAfterPhoto ? (
                <>
                  {compareMode === 'side' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-2xl bg-white border border-soft-border overflow-hidden">
                        <div className="px-3.5 py-2.5 bg-deep-forest text-light-text flex items-center justify-between text-xs">
                          <span className="font-bold">BEFORE</span>
                          <span className="text-botanical-cream tabular-nums">{beforePhoto.captured_date}</span>
                        </div>
                        <div className="aspect-[3/4] bg-inner-page flex items-center justify-center overflow-hidden">
                          <img
                            src={beforePhoto.image_data}
                            alt="Body before"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {beforePhoto.caption && (
                          <div className="px-3.5 py-2 text-xs text-muted-text border-t border-inner-page">
                            {beforePhoto.caption}
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl bg-white border-[1.5px] border-sage-pine overflow-hidden">
                        <div className="px-3.5 py-2.5 bg-rich-moss text-light-text flex items-center justify-between text-xs">
                          <span className="font-bold">
                            AFTER {elapsedDays != null && elapsedDays >= 0 ? `(Day ${elapsedDays})` : ''}
                          </span>
                          <span className="text-botanical-cream tabular-nums">{activeAfterPhoto.captured_date}</span>
                        </div>
                        <div className="aspect-[3/4] bg-inner-page flex items-center justify-center overflow-hidden">
                          <img
                            src={activeAfterPhoto.image_data}
                            alt="Body after"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {activeAfterPhoto.caption && (
                          <div className="px-3.5 py-2 text-xs text-muted-text border-t border-inner-page">
                            {activeAfterPhoto.caption}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white border border-soft-border p-4 space-y-3">
                      <div className="relative mx-auto max-w-md aspect-[3/4] rounded-xl overflow-hidden bg-deep-forest select-none">
                        {/* Base: After */}
                        <img
                          src={activeAfterPhoto.image_data}
                          alt="After comparison"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        {/* Clipped: Before */}
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                        >
                          <img
                            src={beforePhoto.image_data}
                            alt="Before comparison"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {/* Divider line */}
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                          style={{ left: `${sliderPct}%` }}
                        />
                        <div className="absolute top-3 left-3 rounded-lg bg-deep-forest/80 px-2.5 py-1 text-[11px] font-bold text-light-text tabular-nums">
                          BEFORE · {beforePhoto.captured_date}
                        </div>
                        <div className="absolute top-3 right-3 rounded-lg bg-rich-moss/90 px-2.5 py-1 text-[11px] font-bold text-light-text tabular-nums">
                          AFTER · {activeAfterPhoto.captured_date}
                        </div>
                      </div>
                      <div className="max-w-md mx-auto flex items-center gap-3">
                        <span className="text-[11px] font-bold text-muted-text">Before</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sliderPct}
                          onChange={(e) => setSliderPct(Number(e.target.value))}
                          className="flex-1 accent-rich-moss"
                          aria-label="Before and after split slider"
                        />
                        <span className="text-[11px] font-bold text-rich-moss">After</span>
                      </div>
                    </div>
                  )}

                  {/* Day-by-Day After Selector Strip */}
                  {afterPhotos.length > 0 && (
                    <div className="rounded-2xl bg-white border border-soft-border p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-deep-forest">
                          Select After Day to Compare ({afterPhotos.length} logged)
                        </span>
                        <button
                          type="button"
                          onClick={() => setTab('after')}
                          className="text-xs font-bold text-rich-moss hover:underline cursor-pointer"
                        >
                          + Add Today&apos;s After Photo
                        </button>
                      </div>
                      <div className="flex gap-2.5 overflow-x-auto pb-1">
                        {afterPhotos.map((p) => {
                          const selected = p.id === activeAfterPhoto.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedAfterId(p.id)}
                              className={`shrink-0 w-24 rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                                selected
                                  ? 'border-rich-moss ring-2 ring-rich-moss/30'
                                  : 'border-soft-border opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={p.image_data}
                                alt={`After ${p.captured_date}`}
                                className="w-full h-24 object-cover"
                              />
                              <div className="px-2 py-1 bg-white text-[10px] font-bold text-deep-forest tabular-nums truncate">
                                {p.captured_date}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white border border-dashed border-sage-pine p-6 text-center space-y-3">
                    {beforePhoto ? (
                      <>
                        <img
                          src={beforePhoto.image_data}
                          alt="Before preview"
                          className="w-36 h-44 mx-auto rounded-xl object-cover border border-soft-border"
                        />
                        <div className="text-xs font-bold text-rich-moss">
                          Before Picture Ready ({beforePhoto.captured_date})
                        </div>
                      </>
                    ) : (
                      <>
                        <Camera className="w-8 h-8 mx-auto text-sage-pine" />
                        <div className="text-sm font-bold text-deep-forest">1. Add Body Before Picture</div>
                        <p className="text-xs text-muted-text">
                          Upload a starting baseline photo from your desktop or phone.
                        </p>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('before')}
                      className="rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
                    >
                      {beforePhoto ? 'Change Before Picture' : 'Upload Before Picture'}
                    </button>
                  </div>

                  <div className="rounded-2xl bg-white border border-dashed border-sage-pine p-6 text-center space-y-3">
                    {activeAfterPhoto ? (
                      <>
                        <img
                          src={activeAfterPhoto.image_data}
                          alt="After preview"
                          className="w-36 h-44 mx-auto rounded-xl object-cover border border-soft-border"
                        />
                        <div className="text-xs font-bold text-rich-moss">
                          Latest After Ready ({activeAfterPhoto.captured_date})
                        </div>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-8 h-8 mx-auto text-sage-pine" />
                        <div className="text-sm font-bold text-deep-forest">2. After Picture</div>
                        <p className="text-xs text-muted-text">
                          Upload progress photos anytime to compare body transformation against Before.
                        </p>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('after')}
                      className="rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
                    >
                      {activeAfterPhoto ? 'Update After Picture' : 'Upload After Picture'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DESKTOP / PROFILE PICTURE */}
          {tab === 'profile' && (
            <div className="rounded-2xl bg-white border border-soft-border p-5 flex flex-col sm:flex-row items-center gap-6">
              <div className="w-36 h-36 rounded-2xl border border-soft-border bg-inner-page overflow-hidden flex items-center justify-center shrink-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto.image_data}
                    alt={customer.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserCircle2 className="w-16 h-16 text-mist-sage" />
                )}
              </div>
              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div>
                  <h4 className="text-base font-extrabold text-deep-forest">
                    Customer Desktop / Profile Picture
                  </h4>
                  <p className="text-xs text-muted-text mt-0.5">
                    Choose a portrait or headshot from your desktop or mobile gallery. It displays on {customer.name}&apos;s profile card and reports.
                  </p>
                </div>
                <input
                  ref={profileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleUpload(f, 'profile', today, 'Profile picture');
                  }}
                />
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => profileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2.5 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {busy ? 'Processing...' : profilePhoto ? 'Replace Picture' : 'Upload from Desktop'}
                  </button>
                  {profilePhoto && (
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(profilePhoto.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-attn-coral/50 bg-attn-coral/10 px-3.5 py-2.5 text-xs font-bold text-attn-coral hover:bg-attn-coral/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: BODY BEFORE PICTURE */}
          {tab === 'before' && (
            <div className="rounded-2xl bg-white border border-soft-border p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="aspect-[3/4] max-h-[380px] mx-auto w-full max-w-[290px] rounded-2xl border border-soft-border bg-inner-page overflow-hidden flex items-center justify-center">
                {beforePhoto ? (
                  <img
                    src={beforePhoto.image_data}
                    alt="Body before baseline"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-4">
                    <Camera className="w-10 h-10 mx-auto text-mist-sage mb-2" />
                    <p className="text-xs text-muted-text">No Before picture uploaded yet</p>
                  </div>
                )}
              </div>

              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-extrabold text-deep-forest">
                    Body Before Picture (Baseline)
                  </h4>
                  <p className="text-xs text-muted-text mt-0.5">
                    Save the starting baseline photo to compare against your After pictures.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-text mb-1">
                    Captured Date
                  </label>
                  <input
                    type="date"
                    value={beforeDate}
                    onChange={(e) => setBeforeDate(e.target.value)}
                    className="w-full rounded-xl border border-soft-border bg-inner-page/50 px-3 py-2 text-sm text-deep-forest"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-text mb-1">
                    Note / Label (optional)
                  </label>
                  <input
                    value={beforeCaption}
                    onChange={(e) => setBeforeCaption(e.target.value)}
                    placeholder="e.g. Starting Day 1 · 84 kg"
                    className="w-full rounded-xl border border-soft-border bg-inner-page/50 px-3 py-2 text-sm text-deep-forest"
                  />
                </div>

                <input
                  ref={beforeInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleUpload(f, 'before', beforeDate, beforeCaption);
                  }}
                />

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => beforeInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2.5 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {busy ? 'Uploading...' : beforePhoto ? 'Replace Before Photo' : 'Upload Before Photo'}
                  </button>
                  {beforePhoto && (
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(beforePhoto.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-attn-coral/50 bg-attn-coral/10 px-3.5 py-2.5 text-xs font-bold text-attn-coral hover:bg-attn-coral/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DAY-BY-DAY AFTER PICTURES */}
          {tab === 'after' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-soft-border p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-extrabold text-deep-forest">
                    After Picture
                  </h4>
                  <p className="text-xs text-muted-text">
                    Each upload is saved with its date so you can update regularly and compare any date against Before.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-muted-text mb-1">
                      Check-in Date
                    </label>
                    <input
                      type="date"
                      value={afterDate}
                      onChange={(e) => setAfterDate(e.target.value)}
                      className="w-full rounded-xl border border-soft-border bg-inner-page/50 px-3 py-2 text-sm text-deep-forest"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted-text mb-1">
                      Day Note (optional)
                    </label>
                    <input
                      value={afterCaption}
                      onChange={(e) => setAfterCaption(e.target.value)}
                      placeholder="e.g. Day 14 · Feeling lighter"
                      className="w-full rounded-xl border border-soft-border bg-inner-page/50 px-3 py-2 text-sm text-deep-forest"
                    />
                  </div>
                  <div>
                    <input
                      ref={afterInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleUpload(f, 'after', afterDate, afterCaption);
                      }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => afterInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2.5 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {busy ? 'Saving...' : 'Upload After Photo'}
                    </button>
                  </div>
                </div>
              </div>

              {afterPhotos.length === 0 ? (
                <div className="rounded-2xl bg-white border border-soft-border p-8 text-center text-xs text-muted-text">
                  No After pictures logged yet. Upload a photo above to begin comparing transformation.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {afterPhotos.map((p) => {
                    const d = daysBetween(beforePhoto?.captured_date, p.captured_date);
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl bg-white border border-soft-border overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[3/4] bg-inner-page relative">
                          <img
                            src={p.image_data}
                            alt={`After ${p.captured_date}`}
                            className="w-full h-full object-cover"
                          />
                          {d != null && d >= 0 && (
                            <span className="absolute top-2 left-2 rounded-lg bg-deep-forest/80 px-2 py-0.5 text-[10px] font-bold text-botanical-cream tabular-nums">
                              Day {d}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-deep-forest tabular-nums">
                              {p.captured_date}
                            </div>
                            {p.caption && (
                              <div className="text-[11px] text-muted-text line-clamp-2 mt-0.5">
                                {p.caption}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-inner-page">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAfterId(p.id);
                                setTab('compare');
                              }}
                              className="text-[11px] font-bold text-rich-moss hover:underline cursor-pointer"
                            >
                              Compare
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePhoto(p.id)}
                              className="p-1 rounded-lg text-muted-text hover:bg-attn-coral/15 hover:text-attn-coral cursor-pointer"
                              title="Delete photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
