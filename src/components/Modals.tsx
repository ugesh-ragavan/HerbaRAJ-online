import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  BodyCompositionReading,
  CatalogProduct,
  Customer,
  CustomerStatus,
  HandoffDraft,
} from '../types';
import { computeAgeFromDob } from '../utils/imageCompress';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-xl',
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
    <div
      className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-2xl bg-inner-page text-deep-forest border border-soft-border shadow-2xl overflow-hidden`}
    >
      <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-soft-border">
        <div>
          <h3 className="text-base font-bold text-deep-forest">{title}</h3>
          {subtitle && <p className="text-xs text-muted-text mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-muted-text hover:bg-inner-page hover:text-deep-forest cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

const inputClass =
  'w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss';
const labelClass = 'block text-xs font-semibold text-muted-text mb-1';

export const CustomerModal: React.FC<{
  initial?: Customer | null;
  onClose: () => void;
  onSave: (data: Omit<Customer, 'id' | 'created_at' | 'updated_at'>, existingId?: string) => void;
}> = ({ initial, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [age, setAge] = useState(initial?.age != null ? String(initial.age) : '');
  const [dob, setDob] = useState(initial?.dob?.slice(0, 10) || '');
  const [gender, setGender] = useState(initial?.gender || '');
  const [heightCm, setHeightCm] = useState(initial?.height_cm != null ? String(initial.height_cm) : '');
  const [startWeight, setStartWeight] = useState(
    initial?.starting_weight_kg != null ? String(initial.starting_weight_kg) : ''
  );
  const [currWeight, setCurrWeight] = useState(
    initial?.current_weight_kg != null ? String(initial.current_weight_kg) : ''
  );
  const [goal, setGoal] = useState(initial?.goal || '');
  const [status, setStatus] = useState<CustomerStatus>(initial?.status || 'active');
  const [nextFollowUp, setNextFollowUp] = useState(initial?.next_follow_up_at?.slice(0, 10) || '');
  const [latestFeeling, setLatestFeeling] = useState(initial?.latest_feeling || '');
  const [notes, setNotes] = useState(initial?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const sw = startWeight ? Number(startWeight) : null;
    const cw = currWeight ? Number(currWeight) : sw;
    const computedAge = age ? Number(age) : dob ? computeAgeFromDob(dob) : null;
    onSave(
      {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        age: computedAge,
        dob: dob.trim(),
        gender,
        height_cm: heightCm ? Number(heightCm) : null,
        starting_weight_kg: sw,
        current_weight_kg: cw,
        goal: goal.trim(),
        program_start_date: initial?.program_start_date || new Date().toISOString().slice(0, 10),
        latest_feeling: latestFeeling.trim(),
        intake_source: initial?.intake_source || 'coach',
        status,
        consent_status: initial?.consent_status || 'granted',
        notes: notes.trim(),
        next_follow_up_at: nextFollowUp,
      },
      initial?.id
    );
    onClose();
  };

  return (
    <ModalShell
      title={initial ? `Edit Customer · ${initial.name}` : 'Add New Customer'}
      subtitle="Synced securely to your private Firebase Cloud coaching workspace."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Suganthi" />
          </div>
          <div>
            <label className={labelClass}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as CustomerStatus)} className={inputClass}>
              <option value="new">New</option>
              <option value="active">Active</option>
              <option value="follow-up-due">Follow-up Due</option>
              <option value="needs-support">Needs Support</option>
              <option value="paused">Paused</option>
              <option value="completed-goal">Completed Goal</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="customer@example.com" />
          </div>
          <div>
            <label className={labelClass}>Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="+91 ..." />
          </div>
          <div>
            <label className={labelClass}>Age (years)</label>
            <input type="number" min={12} max={110} value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Date of Birth (optional)</label>
            <input
              type="date"
              value={dob}
              onChange={(e) => {
                const nextDob = e.target.value;
                setDob(nextDob);
                if (!age && nextDob) {
                  const calc = computeAgeFromDob(nextDob);
                  if (calc !== null) setAge(String(calc));
                }
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Sex (for BMR & ref weight)</label>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
              <option value="">Not specified</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Height (cm)</label>
            <input type="number" step="0.1" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className={inputClass} placeholder="e.g. 165" />
          </div>
          <div>
            <label className={labelClass}>Next Follow-up Date</label>
            <input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Starting Weight (kg)</label>
            <input type="number" step="0.1" value={startWeight} onChange={(e) => setStartWeight(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Current Weight (kg)</label>
            <input type="number" step="0.1" value={currWeight} onChange={(e) => setCurrWeight(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Primary Wellness Goal</label>
          <input value={goal} onChange={(e) => setGoal(e.target.value)} className={inputClass} placeholder="e.g. Weight loss, Better energy, Improved hydration" />
        </div>
        <div>
          <label className={labelClass}>Latest Check-in Feeling</label>
          <input value={latestFeeling} onChange={(e) => setLatestFeeling(e.target.value)} className={inputClass} placeholder="How are they feeling on their routine?" />
        </div>
        <div>
          <label className={labelClass}>Coach Notes</label>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Routine preferences, hydration, meal notes..." />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-soft-border bg-white text-xs font-semibold text-deep-forest hover:bg-botanical-cream/40 cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-rich-moss text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer">
            {initial ? 'Save Changes' : 'Add Customer'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ReadingModal: React.FC<{
  customer: Customer;
  prefill?: Partial<BodyCompositionReading> | null;
  existingReadings?: BodyCompositionReading[];
  onClose: () => void;
  onSave: (reading: Omit<BodyCompositionReading, 'id' | 'created_at'>) => void;
}> = ({ customer, prefill, existingReadings = [], onClose, onSave }) => {
  const numStr = (v?: number | null) => (v !== null && v !== undefined ? String(v) : '');
  const initialDate = (prefill?.measured_at || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const [measuredAt, setMeasuredAt] = useState(initialDate);

  const existingForDate = existingReadings.find(
    (r) => (r.measured_at || '').slice(0, 10) === measuredAt.slice(0, 10)
  );
  const initialSource = prefill ? prefill : existingForDate || null;

  const [sourceType, setSourceType] = useState<BodyCompositionReading['source_type']>(
    initialSource?.source_type || 'manual'
  );
  const [weight, setWeight] = useState(numStr(initialSource?.body_weight_kg));
  const [bmi, setBmi] = useState(numStr(initialSource?.bmi));
  const [bmr, setBmr] = useState(numStr(initialSource?.bmr_kcal));
  const [bodyFat, setBodyFat] = useState(numStr(initialSource?.body_fat_percent));
  const [vfat, setVfat] = useState(numStr(initialSource?.visceral_fat));
  const [sfat, setSfat] = useState(numStr(initialSource?.subcutaneous_fat_percent));
  const [water, setWater] = useState(numStr(initialSource?.body_water_percent));
  const [muscleRate, setMuscleRate] = useState(numStr(initialSource?.muscle_rate_percent));
  const [proteinMass, setProteinMass] = useState(numStr(initialSource?.protein_mass_kg));
  const [boneMass, setBoneMass] = useState(numStr(initialSource?.bone_mass_kg));
  const [metaAge, setMetaAge] = useState(numStr(initialSource?.metabolic_age));
  const [muscleMass, setMuscleMass] = useState(numStr(initialSource?.muscle_mass_kg));
  const [fatFree, setFatFree] = useState(numStr(initialSource?.weight_without_fat_kg));
  const [skeletal, setSkeletal] = useState(numStr(initialSource?.skeletal_muscle_mass_kg));
  const [obesityLevel, setObesityLevel] = useState(initialSource?.obesity_level || '');
  const [obesityGrade, setObesityGrade] = useState(initialSource?.obesity_grade || '');
  const [notes, setNotes] = useState(initialSource?.source_notes || '');

  const applyReadingToForm = (src: Partial<BodyCompositionReading> | null) => {
    setWeight(numStr(src?.body_weight_kg));
    setBmi(numStr(src?.bmi));
    setBmr(numStr(src?.bmr_kcal));
    setBodyFat(numStr(src?.body_fat_percent));
    setVfat(numStr(src?.visceral_fat));
    setSfat(numStr(src?.subcutaneous_fat_percent));
    setWater(numStr(src?.body_water_percent));
    setMuscleRate(numStr(src?.muscle_rate_percent));
    setProteinMass(numStr(src?.protein_mass_kg));
    setBoneMass(numStr(src?.bone_mass_kg));
    setMetaAge(numStr(src?.metabolic_age));
    setMuscleMass(numStr(src?.muscle_mass_kg));
    setFatFree(numStr(src?.weight_without_fat_kg));
    setSkeletal(numStr(src?.skeletal_muscle_mass_kg));
    setObesityLevel(src?.obesity_level || '');
    setObesityGrade(src?.obesity_grade || '');
    setNotes(src?.source_notes || '');
    setSourceType(src?.source_type || 'manual');
  };

  useEffect(() => {
    if (prefill) {
      applyReadingToForm(prefill);
      if (prefill.measured_at) setMeasuredAt(prefill.measured_at.slice(0, 10));
    }
  }, [prefill]);

  const handleDateChange = (nextDate: string) => {
    setMeasuredAt(nextDate);
    // For manual entry (no screenshot prefill), load any existing entry for that date so edits overwrite cleanly
    if (!prefill) {
      const match = existingReadings.find(
        (r) => (r.measured_at || '').slice(0, 10) === nextDate.slice(0, 10)
      );
      applyReadingToForm(match || null);
    }
  };

  const toNum = (s: string) => (s.trim() === '' ? null : Number(s));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      customer_id: customer.id,
      measured_at: measuredAt.slice(0, 10),
      source_type: sourceType,
      body_weight_kg: toNum(weight),
      bmi: toNum(bmi),
      bmr_kcal: toNum(bmr),
      body_fat_percent: toNum(bodyFat),
      visceral_fat: toNum(vfat),
      subcutaneous_fat_percent: toNum(sfat),
      body_water_percent: toNum(water),
      muscle_rate_percent: toNum(muscleRate),
      protein_mass_kg: toNum(proteinMass),
      bone_mass_kg: toNum(boneMass),
      metabolic_age: toNum(metaAge),
      muscle_mass_kg: toNum(muscleMass),
      weight_without_fat_kg: toNum(fatFree),
      skeletal_muscle_mass_kg: toNum(skeletal),
      obesity_level: obesityLevel.trim() || null,
      obesity_grade: obesityGrade.trim() || null,
      source_notes: notes.trim(),
    });
    onClose();
  };

  return (
    <ModalShell
      title={`Body Composition Reading · ${customer.name}`}
      subtitle={
        sourceType === 'screenshot'
          ? 'Review extracted values from Gemini Vision before saving.'
          : 'Enter any available metrics — partial readings are cleanly supported.'
      }
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {existingForDate && (
          <div className="rounded-xl bg-botanical-cream/80 border border-sage-pine/50 px-3 py-2 text-xs font-medium text-deep-forest">
            An entry already exists for <strong>{measuredAt}</strong> &mdash; saving will overwrite updated values for this date (no duplicate entry).
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-2">
            <label className={labelClass}>Reading Date</label>
            <input type="date" value={measuredAt} onChange={(e) => handleDateChange(e.target.value)} className={inputClass} />
          </div>
          <div className="col-span-2">
            <label className={labelClass}>Source</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as BodyCompositionReading['source_type'])}
              className={inputClass}
            >
              <option value="manual">Manual</option>
              <option value="device">Smart Scale Device</option>
              <option value="screenshot">Screenshot (Gemini Vision)</option>
              <option value="imported">Imported</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Body Weight (kg)</label>
            <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>BMI</label>
            <input type="number" step="0.1" value={bmi} onChange={(e) => setBmi(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>BMR (kcal)</label>
            <input type="number" step="0.1" value={bmr} onChange={(e) => setBmr(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Body Fat (%)</label>
            <input type="number" step="0.1" value={bodyFat} onChange={(e) => setBodyFat(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Visceral Fat (%)</label>
            <input type="number" step="0.1" value={vfat} onChange={(e) => setVfat(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Subcutaneous Fat (%)</label>
            <input type="number" step="0.1" value={sfat} onChange={(e) => setSfat(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Body Water (%)</label>
            <input type="number" step="0.1" value={water} onChange={(e) => setWater(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Muscle Rate (%)</label>
            <input type="number" step="0.1" value={muscleRate} onChange={(e) => setMuscleRate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Protein Mass (kg)</label>
            <input type="number" step="0.1" value={proteinMass} onChange={(e) => setProteinMass(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Bone Mass (kg)</label>
            <input type="number" step="0.1" value={boneMass} onChange={(e) => setBoneMass(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Metabolic Age</label>
            <input type="number" value={metaAge} onChange={(e) => setMetaAge(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Muscle Mass (kg)</label>
            <input type="number" step="0.1" value={muscleMass} onChange={(e) => setMuscleMass(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Weight Without Fat (kg)</label>
            <input type="number" step="0.1" value={fatFree} onChange={(e) => setFatFree(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Skeletal Muscle (kg)</label>
            <input type="number" step="0.1" value={skeletal} onChange={(e) => setSkeletal(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Obesity Level</label>
            <input value={obesityLevel} onChange={(e) => setObesityLevel(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Obesity Grade</label>
            <input value={obesityGrade} onChange={(e) => setObesityGrade(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Source Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="e.g. Morning fasted measurement" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-soft-border bg-white text-xs font-semibold text-deep-forest cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-rich-moss text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer">
            Confirm & Save Reading
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const HandoffReviewModal: React.FC<{
  draft: HandoffDraft;
  onClose: () => void;
  onConfirmSave: (data: Omit<Customer, 'id' | 'created_at' | 'updated_at'>) => void;
}> = ({ draft, onClose, onConfirmSave }) => {
  const [name, setName] = useState(draft.name);
  const [consent, setConsent] = useState(draft.consent_status);
  const [email, setEmail] = useState(draft.email);
  const [phone, setPhone] = useState(draft.phone);
  const [age, setAge] = useState(draft.age ? String(draft.age) : '');
  const [gender, setGender] = useState(draft.gender);
  const [height, setHeight] = useState(draft.height_cm ? String(draft.height_cm) : '');
  const [weight, setWeight] = useState(draft.starting_weight_kg ? String(draft.starting_weight_kg) : '');
  const [goal, setGoal] = useState(draft.goal);
  const [feeling, setFeeling] = useState(draft.latest_feeling);
  const [notes, setNotes] = useState(draft.notes);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (consent === 'declined') {
      onClose();
      return;
    }
    const w = weight ? Number(weight) : null;
    onConfirmSave({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      age: age ? Number(age) : null,
      gender,
      height_cm: height ? Number(height) : null,
      starting_weight_kg: w,
      current_weight_kg: w,
      goal: goal.trim() || 'General wellness',
      program_start_date: draft.program_start_date || new Date().toISOString().slice(0, 10),
      latest_feeling: feeling.trim(),
      intake_source: 'customer_intro',
      status: 'new',
      consent_status: consent,
      consent_date: new Date().toISOString().slice(0, 10),
      notes: notes.trim(),
      next_follow_up_at: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
    });
    onClose();
  };

  return (
    <ModalShell
      title="Review & Save Customer Profile"
      subtitle="Extracted from Customer Introduction Mode. Coach confirmation is required before storing."
      onClose={onClose}
    >
      <form onSubmit={handleSave} className="space-y-3.5">
        <div className="rounded-xl bg-botanical-cream/70 border border-sage-pine px-3.5 py-2.5 text-xs text-deep-forest">
          <strong>Consent Check:</strong> Only save permanent customer records when consent is granted.
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Customer Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Consent Status</label>
            <select
              value={consent}
              onChange={(e) => setConsent(e.target.value as HandoffDraft['consent_status'])}
              className={inputClass}
            >
              <option value="granted">Granted</option>
              <option value="pending">Pending</option>
              <option value="declined">Declined (Do not save)</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Age</label>
            <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Sex</label>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
              <option value="">Not specified</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Height (cm)</label>
            <input type="number" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Starting Weight (kg)</label>
            <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Wellness Goal</label>
          <input value={goal} onChange={(e) => setGoal(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Customer Feeling / Initial Words</label>
          <input value={feeling} onChange={(e) => setFeeling(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Coach Onboarding Notes</label>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-soft-border bg-white text-xs font-semibold text-deep-forest cursor-pointer">
            Discard Draft
          </button>
          <button
            type="submit"
            disabled={consent === 'declined'}
            className="px-5 py-2 rounded-xl bg-rich-moss text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-40 cursor-pointer"
          >
            Save Customer Profile
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ProductModal: React.FC<{
  initial?: CatalogProduct | null;
  categories: string[];
  onClose: () => void;
  onSave: (product: CatalogProduct) => void;
}> = ({ initial, categories, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || '');
  const [category, setCategory] = useState(initial?.category || 'Core Nutrition');
  const [shortDesc, setShortDesc] = useState(initial?.short_description || '');
  const [detailDesc, setDetailDesc] = useState(initial?.detailed_description || '');
  const [nutrition, setNutrition] = useState(initial?.nutrition_highlights || '');
  const [ingredients, setIngredients] = useState(initial?.ingredients || '');
  const [preparation, setPreparation] = useState(initial?.preparation || '');
  const [usage, setUsage] = useState(initial?.usage_guidance || '');
  const [allergens, setAllergens] = useState(initial?.allergen_information || '');
  const [sourceRef, setSourceRef] = useState(
    initial?.source_reference || 'Official Herbalife Product Label (Coach KB)'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: initial?.id || `custom-${Date.now()}`,
      name: name.trim(),
      category: category.trim() || 'Core Nutrition',
      short_description: shortDesc.trim(),
      detailed_description: detailDesc.trim() || shortDesc.trim(),
      nutrition_highlights: nutrition.trim(),
      ingredients: ingredients.trim(),
      preparation: preparation.trim(),
      usage_guidance: usage.trim(),
      allergen_information: allergens.trim(),
      source_reference: sourceRef.trim(),
      isCustom: true,
    });
    onClose();
  };

  return (
    <ModalShell
      title={initial ? `Edit Product · ${initial.name}` : 'Add Grounded Product Entry'}
      subtitle="Add verified product label facts to your Coach Knowledge Base."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Product Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Category</label>
            <input list="cat-list" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} />
            <datalist id="cat-list">
              {categories.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>
        <div>
          <label className={labelClass}>Short Overview</label>
          <input value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Detailed Description</label>
          <textarea rows={2} value={detailDesc} onChange={(e) => setDetailDesc(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Nutrition / Key Figures</label>
          <input value={nutrition} onChange={(e) => setNutrition(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Key Ingredients</label>
          <input value={ingredients} onChange={(e) => setIngredients(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Preparation</label>
            <input value={preparation} onChange={(e) => setPreparation(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Usage Guidance</label>
            <input value={usage} onChange={(e) => setUsage(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Warnings / Allergens</label>
            <input value={allergens} onChange={(e) => setAllergens(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Source Reference</label>
            <input value={sourceRef} onChange={(e) => setSourceRef(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-soft-border bg-white text-xs font-semibold text-deep-forest cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-rich-moss text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer">
            Save Product
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const FollowUpModal: React.FC<{
  customers: Customer[];
  defaultCustomerId?: string;
  onClose: () => void;
  onSave: (customerId: string, dueAt: string, summary: string) => void;
}> = ({ customers, defaultCustomerId, onClose, onSave }) => {
  const [customerId, setCustomerId] = useState(defaultCustomerId || customers[0]?.id || '');
  const [dueAt, setDueAt] = useState(new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10));
  const [summary, setSummary] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !summary.trim()) return;
    onSave(customerId, dueAt, summary.trim());
    onClose();
  };

  return (
    <ModalShell title="Schedule Follow-up Check-in" onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className={labelClass}>Customer</label>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Due Date</label>
          <input type="date" required value={dueAt} onChange={(e) => setDueAt(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Check-in Summary</label>
          <textarea
            rows={2}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className={inputClass}
            placeholder="e.g. Check weekly hydration, meal routine, and log body composition reading"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-soft-border bg-white text-xs font-semibold text-deep-forest cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-rich-moss text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer">
            Schedule Follow-up
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
