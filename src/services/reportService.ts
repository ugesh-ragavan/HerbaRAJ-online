import type { BodyCompositionReading, CoachProfile, Customer, CustomerPhoto } from '../types';
import {
  ALL_METRIC_SPECS,
  compareReadings,
  type WellnessCalculationResult,
} from './progressService';

const DISCLAIMER =
  'This summary is for general wellness coaching and is not medical advice or a diagnosis. Body-composition measurements can vary based on device, timing, hydration, and other conditions.';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface PrimarySummaryItems {
  ageText: string;
  dobText: string | null;
  weightText: string;
  weightDeltaText: string;
  bmrText: string;
  updatedDate: string;
}

function getPrimaryParameters(
  customer: Customer,
  latest: BodyCompositionReading | null,
  deltas: Record<string, number>,
  wellness?: WellnessCalculationResult | null
): PrimarySummaryItems {
  const ageText = customer.age != null ? `${customer.age} yrs` : 'Not set';
  const dobText = customer.dob && customer.dob.trim() ? customer.dob.trim().slice(0, 10) : null;

  const weightVal = latest?.body_weight_kg ?? customer.current_weight_kg ?? null;
  const weightText = weightVal != null ? `${weightVal} kg` : 'Not recorded';
  const wDelta = deltas.body_weight_kg;
  const weightDeltaText =
    typeof wDelta === 'number' && wDelta !== 0
      ? `${wDelta > 0 ? '↑' : '↓'} ${Math.abs(wDelta)} kg vs prev`
      : '';

  const recordedBmr = latest?.bmr_kcal ?? null;
  const estimatedBmr = wellness?.metrics.bmr_kcal ?? null;
  const bmrText =
    recordedBmr != null
      ? `${recordedBmr} kcal`
      : estimatedBmr != null
      ? `${estimatedBmr} kcal (est.)`
      : 'Not recorded';

  const updatedDate =
    latest?.measured_at?.slice(0, 10) ||
    customer.updated_at?.slice(0, 10) ||
    new Date().toISOString().slice(0, 10);

  return { ageText, dobText, weightText, weightDeltaText, bmrText, updatedDate };
}

function getSecondaryMetricSpecs(latest: BodyCompositionReading | null) {
  return ALL_METRIC_SPECS.filter(
    (s) =>
      s.field !== 'body_weight_kg' &&
      s.field !== 'bmr_kcal' &&
      (s.isKey || (latest && latest[s.field] != null && latest[s.field] !== ''))
  );
}

function buildTrendSvgInline(
  title: string,
  unit: string,
  points: Array<{ date: string; value: number }>,
  stroke: string
): string {
  if (points.length < 2) return '';
  const w = 320;
  const h = 128;
  const padL = 38;
  const padR = 16;
  const padT = 26;
  const padB = 24;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const vals = points.map((p) => p.value);
  const vmin = Math.min(...vals);
  const vmax = Math.max(...vals);
  const span = Math.max(0.5, vmax - vmin);

  const coords = points.map((p, i) => ({
    x: padL + (pw * i) / Math.max(1, points.length - 1),
    y: padT + ph - ((p.value - vmin) / span) * ph,
    date: p.date.slice(0, 10),
    value: p.value,
  }));

  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const delta = Math.round((vals[vals.length - 1] - vals[0]) * 100) / 100;
  const dirTxt = `${delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} ${Math.abs(delta)} ${unit}`.trim();

  const dots = coords
    .map(
      (c) =>
        `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.8" fill="${stroke}" stroke="#FFFFFF" stroke-width="1.5"/>` +
        `<text x="${c.x.toFixed(1)}" y="${(c.y - 7).toFixed(1)}" text-anchor="middle" font-size="9" font-family="DM Sans,sans-serif" fill="#0F2A1D">${c.value}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${w} ${h}" style="max-width:${w}px;border:1px solid #C9D8C7;border-radius:10px;background:#FFFFFF;">
    <text x="12" y="16" font-size="11" font-weight="700" font-family="Plus Jakarta Sans,sans-serif" fill="#0F2A1D">${esc(title)} (${esc(unit || 'val')})</text>
    <text x="${w - 12}" y="16" text-anchor="end" font-size="10" font-weight="700" font-family="DM Sans,sans-serif" fill="#375534">${esc(dirTxt)}</text>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#C9D8C7" stroke-width="1"/>
    <line x1="${padL}" y1="${padT + ph}" x2="${w - padR}" y2="${padT + ph}" stroke="#C9D8C7" stroke-width="1"/>
    <polyline fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>
    ${dots}
    <text x="${padL}" y="${h - 7}" font-size="8.5" fill="#4A6650">${esc(coords[0].date)}</text>
    <text x="${w - padR}" y="${h - 7}" text-anchor="end" font-size="8.5" fill="#4A6650">${esc(coords[coords.length - 1].date)}</text>
  </svg>`;
}

export function buildReportHtml(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  readingsHistory: BodyCompositionReading[];
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType?: 'summary' | 'certificate';
  beforePhoto?: CustomerPhoto | null;
  afterPhoto?: CustomerPhoto | null;
}): string {
  const {
    coach,
    customer,
    latest,
    previous,
    readingsHistory,
    wellness,
    coachNote = '',
    reportType = 'summary',
    beforePhoto = null,
    afterPhoto = null,
  } = params;

  const { deltas, summaryLines } = compareReadings(latest, previous);
  const primary = getPrimaryParameters(customer, latest, deltas, wellness);
  const dateStr = primary.updatedDate;

  if (reportType === 'certificate') {
    const highlights = summaryLines.map((l) => `<li>${esc(l)}</li>`).join('');
    return `
      <div style="font-family:'Plus Jakarta Sans','DM Sans',system-ui,sans-serif;background:#FFFFFF;border:6px double #375534;border-radius:16px;padding:34px;color:#0F2A1D;max-width:760px;margin:0 auto;">
        <div style="text-align:center;border-bottom:1px solid #C9D8C7;padding-bottom:18px;margin-bottom:22px;">
          <div style="font-size:11px;letter-spacing:2px;font-weight:700;color:#6B9071;text-transform:uppercase;">${esc(coach.businessName || 'HerbaRAJ Wellness Studio')}</div>
          <h1 style="font-size:28px;margin:8px 0 4px;color:#0F2A1D;">Best Progress Recognition</h1>
          <div style="font-size:13px;color:#4A6650;">Wellness Consistency & Healthy Lifestyle Milestone</div>
        </div>
        <div style="text-align:center;margin:24px 0;">
          <div style="font-size:12px;color:#4A6650;">Proudly presented to</div>
          <div style="font-size:32px;font-weight:800;color:#375534;margin:6px 0;">${esc(customer.name)}</div>
          <div style="font-size:14px;color:#0F2A1D;max-width:520px;margin:0 auto;line-height:1.6;">
            For showing inspiring dedication toward <strong>${esc(customer.goal || 'healthy daily wellness habits')}</strong>.
          </div>
        </div>
        <div style="background:#F2F6EE;border:1px solid #C9D8C7;border-radius:12px;padding:16px 20px;margin:20px 0;">
          <div style="font-weight:700;font-size:12px;color:#375534;margin-bottom:6px;">Recorded Progress Highlights</div>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:#0F2A1D;line-height:1.6;">${highlights}</ul>
        </div>
        ${coachNote ? `<div style="font-style:italic;color:#375534;font-size:13px;text-align:center;margin:16px 0;">"${esc(coachNote)}"</div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:30px;padding-top:16px;border-top:1px solid #C9D8C7;font-size:12px;color:#4A6650;">
          <div><strong style="color:#0F2A1D;">${esc(coach.name)}</strong><br/>Wellness Coach</div>
          <div style="text-align:right;">Updated: <strong>${esc(dateStr)}</strong></div>
        </div>
      </div>`;
  }

  // Section 1: Primary Parameters Strip (Age, Optional DOB, Weight kg, BMR, Updated Date)
  const primaryCards: Array<{ label: string; value: string; sub?: string; highlight?: boolean }> = [
    { label: 'Age', value: primary.ageText },
    ...(primary.dobText ? [{ label: 'DOB', value: primary.dobText }] : []),
    { label: 'Weight', value: primary.weightText, sub: primary.weightDeltaText, highlight: true },
    { label: 'BMR', value: primary.bmrText, highlight: true },
    { label: 'Updated Date', value: primary.updatedDate },
  ];

  const primaryHtml = `
    <div style="margin-bottom:18px;">
      <div style="font-size:11px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#375534;margin-bottom:8px;">Primary Parameters</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;">
        ${primaryCards
          .map(
            (card) => `
          <div style="background:${card.highlight ? '#E3EED4' : '#F2F6EE'};border:1.5px solid ${card.highlight ? '#375534' : '#C9D8C7'};border-radius:10px;padding:10px 12px;">
            <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#4A6650;">${esc(card.label)}</div>
            <div style="font-size:18px;font-weight:800;color:#0F2A1D;margin-top:3px;">${esc(card.value)}</div>
            ${card.sub ? `<div style="font-size:11px;font-weight:700;color:#375534;margin-top:2px;">${esc(card.sub)}</div>` : ''}
          </div>`
          )
          .join('')}
      </div>
    </div>`;

  // Section 2: Rest of the Parameters
  const secondarySpecs = getSecondaryMetricSpecs(latest);
  const secondaryCards = secondarySpecs
    .map((spec) => {
      const val = latest ? latest[spec.field] : null;
      const isRec = val !== null && val !== undefined && val !== '';
      const valStr = isRec ? `${val} ${spec.unit}`.trim() : 'Not recorded';
      const delta = deltas[spec.field];
      const deltaHtml =
        typeof delta === 'number' && delta !== 0
          ? `<div style="font-size:11px;font-weight:700;color:#375534;margin-top:3px;">${delta > 0 ? '↑' : '↓'} ${Math.abs(delta)} ${spec.unit} vs prev</div>`
          : '';
      return `<div style="background:${isRec ? '#F2F6EE' : '#FAFAFA'};border:1px solid ${isRec ? '#6B9071' : '#DCE5DC'};border-radius:10px;padding:10px 12px;">
        <div style="font-size:11px;font-weight:600;color:#4A6650;">${esc(spec.label)}</div>
        <div style="font-size:15px;font-weight:800;color:${isRec ? '#0F2A1D' : '#8A9E8E'};margin-top:3px;">${esc(valStr)}</div>
        ${deltaHtml}
      </div>`;
    })
    .join('');

  const ordered = [...readingsHistory].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const weightPts = ordered
    .filter((r) => typeof r.body_weight_kg === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_weight_kg as number }));
  const fatPts = ordered
    .filter((r) => typeof r.body_fat_percent === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_fat_percent as number }));

  const chartsHtml =
    weightPts.length >= 2 || fatPts.length >= 2
      ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:16px 0;">
          ${buildTrendSvgInline('Weight Trend', 'kg', weightPts, '#6B9071')}
          ${buildTrendSvgInline('Body Fat Trend', '%', fatPts, '#375534')}
        </div>`
      : '';

  const photosHtml =
    beforePhoto && afterPhoto
      ? `<div style="margin-top:16px;border:1px solid #C9D8C7;border-radius:12px;padding:14px 16px;background:#F2F6EE;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#375534;margin-bottom:10px;">Body Transformation (Before vs. Latest After)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div style="background:#FFFFFF;border:1px solid #C9D8C7;border-radius:10px;overflow:hidden;">
              <div style="padding:6px 10px;background:#0F2A1D;color:#F5F9EF;font-size:11px;font-weight:700;">BEFORE · ${esc(beforePhoto.captured_date)}</div>
              <img src="${beforePhoto.image_data}" alt="Before" style="width:100%;height:220px;object-fit:cover;display:block;" />
            </div>
            <div style="background:#FFFFFF;border:1px solid #6B9071;border-radius:10px;overflow:hidden;">
              <div style="padding:6px 10px;background:#375534;color:#F5F9EF;font-size:11px;font-weight:700;">AFTER · ${esc(afterPhoto.captured_date)}</div>
              <img src="${afterPhoto.image_data}" alt="After" style="width:100%;height:220px;object-fit:cover;display:block;" />
            </div>
          </div>
        </div>`
      : '';

  const macros = wellness?.metrics.macros;
  const wellnessHtml = wellness
    ? `<div style="background:#FFFFFF;border:1px solid #C9D8C7;border-radius:12px;padding:14px 16px;margin-top:16px;">
        <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#375534;margin-bottom:8px;">Daily Energy &amp; Macro Targets</div>
        <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:#0F2A1D;margin-bottom:8px;">
          ${wellness.metrics.estimated_daily_energy_kcal ? `<span><strong>TDEE:</strong> ${wellness.metrics.estimated_daily_energy_kcal} kcal</span>` : ''}
          ${wellness.metrics.target_calories_kcal ? `<span><strong>Target:</strong> ${wellness.metrics.target_calories_kcal} kcal/day</span>` : ''}
          ${wellness.metrics.reference_weight_kg ? `<span><strong>Height Ref:</strong> ${wellness.metrics.reference_weight_kg} kg</span>` : ''}
        </div>
        ${
          macros
            ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;">
                <div style="background:#E3EED4;padding:8px 10px;border-radius:8px;font-size:12px;"><strong>Protein:</strong> ${macros.protein_g}g (${macros.protein_pct}%)</div>
                <div style="background:#F2F6EE;padding:8px 10px;border-radius:8px;font-size:12px;"><strong>Carbs:</strong> ${macros.carbs_g}g (${macros.carbs_pct}%)</div>
                <div style="background:#F2F6EE;padding:8px 10px;border-radius:8px;font-size:12px;"><strong>Fat:</strong> ${macros.fat_g}g (${macros.fat_pct}%)</div>
              </div>`
            : ''
        }
      </div>`
    : '';

  return `
    <div style="font-family:'DM Sans',system-ui,sans-serif;color:#0F2A1D;max-width:780px;margin:0 auto;background:#FFFFFF;border:1px solid #C9D8C7;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(90deg,#0F2A1D 0%,#375534 55%,#6B9071 100%);color:#F5F9EF;padding:18px 24px;">
        <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#AEC3B0;font-weight:700;">${esc(coach.businessName || 'HerbaRAJ Wellness Coaching')}</div>
        <div style="font-size:21px;font-weight:800;margin-top:4px;">${esc(customer.name)} — Wellness Report</div>
        <div style="font-size:12px;color:#E3EED4;margin-top:5px;">
          Coach: <strong>${esc(coach.name)}</strong> &nbsp;·&nbsp;
          Goal: ${esc(customer.goal || 'General Wellness')} &nbsp;·&nbsp;
          Updated: <strong>${esc(dateStr)}</strong>
        </div>
      </div>
      <div style="padding:20px 24px;">
        ${primaryHtml}
        <div style="background:#F2F6EE;border-left:4px solid #375534;border-radius:8px;padding:10px 14px;font-size:12.5px;color:#0F2A1D;margin-bottom:18px;">
          <strong>Progress Summary:</strong> ${summaryLines.map(esc).join(' ')}
        </div>
        <div style="font-size:11px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#375534;margin-bottom:8px;">Other Body Parameters</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:10px;">
          ${secondaryCards}
        </div>
        ${photosHtml}
        ${chartsHtml}
        ${wellnessHtml}
        ${
          coachNote
            ? `<div style="margin-top:16px;padding:12px 14px;background:#F2F6EE;border-radius:10px;border:1px solid #C9D8C7;font-size:12.5px;">
                <strong style="color:#375534;">Coach Note:</strong> ${esc(coachNote)}
              </div>`
            : ''
        }
        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #C9D8C7;font-size:11px;color:#4A6650;line-height:1.5;">
          ${esc(DISCLAIMER)}
        </div>
      </div>
    </div>`;
}

export function printReportAsPdf(title: string, htmlContent: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><title>${esc(title)}</title>
    <style>
      @page { margin: 14mm; }
      body { margin: 0; padding: 16px; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    </style>
  </head><body>${htmlContent}</body></html>`);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }, 250);
}

function renderReportCanvas(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): { canvas: HTMLCanvasElement; filename: string } | null {
  const { coach, customer, latest, previous, wellness, coachNote, reportType } = params;
  const { deltas, summaryLines } = compareReadings(latest, previous);
  const primary = getPrimaryParameters(customer, latest, deltas, wellness);

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = reportType === 'certificate' ? 760 : 1000;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#F2F6EE';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0, '#0F2A1D');
  grad.addColorStop(0.55, '#375534');
  grad.addColorStop(1, '#6B9071');
  ctx.fillStyle = grad;
  ctx.fillRect(40, 40, canvas.width - 80, 145);

  ctx.fillStyle = '#AEC3B0';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((coach.businessName || 'HerbaRAJ Wellness Coaching').toUpperCase(), 76, 84);

  ctx.fillStyle = '#F5F9EF';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    reportType === 'certificate' ? 'Best Progress Recognition' : `${customer.name} — Wellness Report`,
    76,
    130
  );

  ctx.fillStyle = '#E3EED4';
  ctx.font = '500 18px "DM Sans", sans-serif';
  const dateStr = primary.updatedDate;
  ctx.fillText(`Coach: ${coach.name}   ·   Updated: ${dateStr}`, 76, 165);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#C9D8C7';
  ctx.lineWidth = 2;
  ctx.fillRect(40, 205, canvas.width - 80, canvas.height - 245);
  ctx.strokeRect(40, 205, canvas.width - 80, canvas.height - 245);

  if (reportType === 'certificate') {
    ctx.fillStyle = '#4A6650';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PROUDLY PRESENTED TO', canvas.width / 2, 290);

    ctx.fillStyle = '#0F2A1D';
    ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(customer.name, canvas.width / 2, 360);

    ctx.fillStyle = '#375534';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText(`Goal: ${customer.goal || 'Healthy Daily Wellness Routine'}`, canvas.width / 2, 420);

    ctx.fillStyle = '#0F2A1D';
    ctx.font = '500 20px "DM Sans", sans-serif';
    summaryLines.slice(0, 3).forEach((line, idx) => {
      ctx.fillText(line.slice(0, 80), canvas.width / 2, 490 + idx * 36);
    });

    if (coachNote) {
      ctx.fillStyle = '#4A6650';
      ctx.font = 'italic 20px "DM Sans", sans-serif';
      ctx.fillText(`"${coachNote.slice(0, 76)}"`, canvas.width / 2, 625);
    }
    ctx.textAlign = 'left';
  } else {
    // Section 1: Primary Parameters Strip
    ctx.fillStyle = '#375534';
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PRIMARY PARAMETERS', 76, 242);

    const primaryBoxes: Array<{ label: string; value: string; highlight?: boolean }> = [
      { label: 'AGE', value: primary.ageText },
      ...(primary.dobText ? [{ label: 'DOB', value: primary.dobText }] : []),
      { label: 'WEIGHT', value: primary.weightText, highlight: true },
      { label: 'BMR', value: primary.bmrText, highlight: true },
      { label: 'UPDATED DATE', value: primary.updatedDate },
    ];
    const gap = 14;
    const totalW = canvas.width - 152;
    const boxW = Math.floor((totalW - gap * (primaryBoxes.length - 1)) / primaryBoxes.length);
    primaryBoxes.forEach((box, idx) => {
      const bx = 76 + idx * (boxW + gap);
      const by = 256;
      ctx.fillStyle = box.highlight ? '#E3EED4' : '#F2F6EE';
      ctx.strokeStyle = box.highlight ? '#375534' : '#C9D8C7';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, boxW, 88);
      ctx.strokeRect(bx, by, boxW, 88);

      ctx.fillStyle = '#4A6650';
      ctx.font = '700 13px "DM Sans", sans-serif';
      ctx.fillText(box.label, bx + 14, by + 28);

      ctx.fillStyle = '#0F2A1D';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(box.value, bx + 14, by + 64);
    });

    // Progress summary strip
    ctx.fillStyle = '#0F2A1D';
    ctx.font = '700 17px "DM Sans", sans-serif';
    ctx.fillText(`Progress: ${summaryLines[0] || ''}`.slice(0, 92), 76, 382);

    // Section 2: Other Body Parameters
    ctx.fillStyle = '#375534';
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OTHER BODY PARAMETERS', 76, 422);

    const secondarySpecs = getSecondaryMetricSpecs(latest).slice(0, 8);
    secondarySpecs.forEach((spec, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 76 + col * 474;
      const y = 438 + row * 102;
      const val = latest ? latest[spec.field] : null;
      const hasVal = val !== null && val !== undefined && val !== '';

      ctx.fillStyle = hasVal ? '#F2F6EE' : '#FAFAFA';
      ctx.strokeStyle = hasVal ? '#6B9071' : '#DCE5DC';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, 450, 84);
      ctx.strokeRect(x, y, 450, 84);

      ctx.fillStyle = '#4A6650';
      ctx.font = '600 16px "DM Sans", sans-serif';
      ctx.fillText(spec.label, x + 18, y + 30);

      ctx.fillStyle = hasVal ? '#0F2A1D' : '#8A9E8E';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(hasVal ? `${val} ${spec.unit}`.trim() : 'Not recorded', x + 18, y + 64);
    });

    if (coachNote) {
      ctx.fillStyle = '#375534';
      ctx.font = '600 17px "DM Sans", sans-serif';
      ctx.fillText(`Coach Note: ${coachNote.slice(0, 84)}`, 76, 875);
    }

    ctx.fillStyle = '#4A6650';
    ctx.font = '400 13.5px "DM Sans", sans-serif';
    ctx.fillText(DISCLAIMER.slice(0, 110), 76, 922);
  }

  const slug = customer.name.replace(/[^a-zA-Z0-9]+/g, '_') || 'Customer';
  return {
    canvas,
    filename: `HerbaRAJ_${reportType}_${slug}_${dateStr}.png`,
  };
}

export function downloadReportAsPng(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): string | null {
  const rendered = renderReportCanvas(params);
  if (!rendered) return null;
  const link = document.createElement('a');
  link.download = rendered.filename;
  link.href = rendered.canvas.toDataURL('image/png');
  link.click();
  return rendered.filename;
}

export async function copyReportPngToClipboard(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): Promise<boolean> {
  const rendered = renderReportCanvas(params);
  if (!rendered) return false;
  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      rendered.canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      return false;
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function renderReportPngBlob(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): Promise<{ blob: Blob; filename: string } | null> {
  const rendered = renderReportCanvas(params);
  if (!rendered) return null;
  const blob = await new Promise<Blob | null>((resolve) =>
    rendered.canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, filename: rendered.filename };
}

export function buildMailtoHref(to: string, subject: string, body: string): string {
  const cleanTo = to.trim();
  const params: string[] = [];
  if (subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return `mailto:${encodeURIComponent(cleanTo)}${query}`;
}

export function buildGmailComposeHref(to: string, subject: string, body: string): string {
  const base = 'https://mail.google.com/mail/?view=cm&fs=1';
  const parts: string[] = [];
  if (to.trim()) parts.push(`to=${encodeURIComponent(to.trim())}`);
  if (subject.trim()) parts.push(`su=${encodeURIComponent(subject.trim())}`);

  let safeBody = body.trim();
  if (safeBody) {
    // Keep total Gmail compose URL well within browser/Gmail URL limits (~1850 chars)
    // so Gmail NEVER drops the body parameter.
    const prefixLen = base.length + parts.join('&').length + 12;
    const maxEncodedBody = Math.max(400, 1850 - prefixLen);
    let encoded = encodeURIComponent(safeBody);
    while (encoded.length > maxEncodedBody && safeBody.length > 100) {
      safeBody = `${safeBody.slice(0, Math.floor(safeBody.length * 0.85)).trimEnd()}\n...`;
      encoded = encodeURIComponent(safeBody);
    }
    parts.push(`body=${encoded}`);
  }

  return parts.length > 0 ? `${base}&${parts.join('&')}` : base;
}

export async function copyRichHtmlToClipboard(html: string, plainText: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch {
    // Fall through to DOM selection copy for iframe/browser compatibility
  }

  try {
    const container = document.createElement('div');
    container.innerHTML = html;
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.background = '#FFFFFF';
    document.body.appendChild(container);
    const range = document.createRange();
    range.selectNodeContents(container);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    const ok = document.execCommand('copy');
    selection?.removeAllRanges();
    document.body.removeChild(container);
    if (ok) return true;
  } catch {
    // Fall through to plain text clipboard
  }

  try {
    await navigator.clipboard.writeText(plainText);
    return true;
  } catch {
    return false;
  }
}

export function buildGraphicalEmailHtml(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  readingsHistory: BodyCompositionReading[];
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): string {
  const {
    coach,
    customer,
    latest,
    previous,
    readingsHistory,
    wellness,
    coachNote = '',
    reportType,
  } = params;

  const { deltas, summaryLines } = compareReadings(latest, previous);
  const dateStr = latest?.measured_at?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const studio = coach.businessName || 'HerbaRAJ Wellness Studio';

  if (reportType === 'certificate') {
    const bullets = summaryLines
      .map(
        (line) =>
          `<tr><td style="padding:4px 0;font-size:13px;color:#0F2A1D;line-height:1.5;">&#10003;&nbsp; ${esc(line)}</td></tr>`
      )
      .join('');

    return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;background-color:#FFFFFF;border:4px double #375534;border-radius:14px;overflow:hidden;">
        <tr>
          <td style="background-color:#0F2A1D;padding:24px;text-align:center;color:#F5F9EF;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#AEC3B0;font-weight:bold;">${esc(studio)}</div>
            <div style="font-size:26px;font-weight:800;margin-top:6px;color:#FFFFFF;">Best Progress Recognition</div>
            <div style="font-size:12px;color:#E3EED4;margin-top:4px;">Wellness Consistency &amp; Healthy Lifestyle Milestone</div>
          </td>
        </tr>
        <tr>
          <td style="padding:26px 24px;text-align:center;">
            <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#4A6650;font-weight:bold;">Proudly Presented To</div>
            <div style="font-size:30px;font-weight:800;color:#375534;margin:8px 0;">${esc(customer.name)}</div>
            <div style="font-size:14px;color:#0F2A1D;line-height:1.6;">
              For inspiring commitment toward <strong>${esc(customer.goal || 'healthy daily wellness habits')}</strong>.
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;background-color:#F2F6EE;border:1px solid #C9D8C7;border-radius:10px;text-align:left;">
              <tr>
                <td style="padding:14px 18px;">
                  <div style="font-size:12px;font-weight:bold;color:#375534;margin-bottom:6px;text-transform:uppercase;">Progress Highlights</div>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${bullets}</table>
                </td>
              </tr>
            </table>
            ${
              coachNote.trim()
                ? `<div style="margin-top:16px;padding:12px 16px;background-color:#E3EED4;border-left:4px solid #375534;border-radius:8px;text-align:left;font-size:13px;color:#0F2A1D;font-style:italic;">"${esc(coachNote.trim())}"</div>`
                : ''
            }
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;border-top:1px solid #C9D8C7;padding-top:14px;">
              <tr>
                <td style="text-align:left;font-size:12px;color:#4A6650;">
                  <strong style="color:#0F2A1D;">${esc(coach.name)}</strong><br/>Wellness Coach${coach.phone ? ` · ${esc(coach.phone)}` : ''}
                </td>
                <td style="text-align:right;font-size:12px;color:#4A6650;">
                  Date: <strong style="color:#0F2A1D;">${esc(dateStr)}</strong>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`.trim();
  }

  const primary = getPrimaryParameters(customer, latest, deltas, wellness);
  const primaryItems: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Age', value: primary.ageText },
    ...(primary.dobText ? [{ label: 'DOB', value: primary.dobText }] : []),
    { label: 'Weight', value: primary.weightText, highlight: true },
    { label: 'BMR', value: primary.bmrText, highlight: true },
    { label: 'Updated', value: primary.updatedDate },
  ];
  const primaryCells = primaryItems
    .map(
      (item) => `<td valign="top" style="padding:4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${item.highlight ? '#E3EED4' : '#F2F6EE'};border:1px solid ${item.highlight ? '#375534' : '#C9D8C7'};border-radius:8px;">
          <tr>
            <td style="padding:8px 10px;">
              <div style="font-size:10px;font-weight:bold;text-transform:uppercase;color:#4A6650;">${esc(item.label)}</div>
              <div style="font-size:15px;font-weight:800;color:#0F2A1D;margin-top:2px;">${esc(item.value)}</div>
            </td>
          </tr>
        </table>
      </td>`
    )
    .join('');

  // Pair remaining parameters into 2-column email-safe table rows
  const recordedSpecs = getSecondaryMetricSpecs(latest);

  const metricRows: string[] = [];
  for (let i = 0; i < recordedSpecs.length; i += 2) {
    const pair = [recordedSpecs[i], recordedSpecs[i + 1]];
    const cells = pair
      .map((spec) => {
        if (!spec) return `<td width="50%" style="padding:5px;"></td>`;
        const val = latest ? latest[spec.field] : null;
        const isRec = val !== null && val !== undefined && val !== '';
        const valStr = isRec ? `${val} ${spec.unit}`.trim() : 'Not recorded';
        const delta = deltas[spec.field];
        const deltaBadge =
          typeof delta === 'number' && delta !== 0
            ? `<div style="margin-top:4px;font-size:11px;font-weight:bold;color:#375534;">${delta > 0 ? '&#9650;' : '&#9660;'} ${Math.abs(delta)} ${esc(spec.unit)} vs prev</div>`
            : '';

        return `<td width="50%" valign="top" style="padding:5px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${isRec ? '#F2F6EE' : '#FAFAFA'};border:1px solid ${isRec ? '#6B9071' : '#DCE5DC'};border-radius:10px;">
            <tr>
              <td style="padding:10px 12px;">
                <div style="font-size:11px;font-weight:bold;color:#4A6650;">${esc(spec.label)}</div>
                <div style="font-size:17px;font-weight:800;color:${isRec ? '#0F2A1D' : '#8A9E8E'};margin-top:3px;">${esc(valStr)}</div>
                ${deltaBadge}
              </td>
            </tr>
          </table>
        </td>`;
      })
      .join('');
    metricRows.push(`<tr>${cells}</tr>`);
  }

  // Gmail-safe graphical bar chart for Weight Trend (pure HTML table bars, no SVG stripped by Gmail)
  const ordered = [...readingsHistory].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const weightPts = ordered
    .filter((r) => typeof r.body_weight_kg === 'number')
    .slice(-5)
    .map((r) => ({ date: r.measured_at.slice(0, 10), value: r.body_weight_kg as number }));

  let trendBarsHtml = '';
  if (weightPts.length >= 2) {
    const maxW = Math.max(...weightPts.map((p) => p.value), 1);
    const minW = Math.min(...weightPts.map((p) => p.value));
    const span = Math.max(maxW - minW, 1);
    const bars = weightPts
      .map((pt, idx) => {
        const pct = Math.round(35 + ((pt.value - minW) / span) * 60);
        const isLast = idx === weightPts.length - 1;
        return `<tr>
          <td width="86" style="padding:4px 0;font-size:11px;color:#4A6650;white-space:nowrap;">${esc(pt.date)}</td>
          <td style="padding:4px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#E3EED4;border-radius:6px;overflow:hidden;">
              <tr>
                <td width="${pct}%" style="background-color:${isLast ? '#375534' : '#6B9071'};height:12px;border-radius:6px;font-size:1px;line-height:1px;">&nbsp;</td>
                <td style="font-size:1px;line-height:1px;">&nbsp;</td>
              </tr>
            </table>
          </td>
          <td width="64" align="right" style="padding:4px 0;font-size:12px;font-weight:bold;color:#0F2A1D;white-space:nowrap;">${pt.value} kg</td>
        </tr>`;
      })
      .join('');

    trendBarsHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background-color:#FFFFFF;border:1px solid #C9D8C7;border-radius:10px;">
        <tr>
          <td style="padding:14px 16px;">
            <div style="font-size:12px;font-weight:bold;color:#375534;text-transform:uppercase;margin-bottom:8px;">Weight Progress Visual</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${bars}</table>
          </td>
        </tr>
      </table>`;
  }

  // Graphical Macro stacked bar & calorie cards
  const macros = wellness?.metrics.macros;
  let wellnessHtml = '';
  if (wellness?.metrics) {
    const wm = wellness.metrics;
    const pPct = macros?.protein_pct ?? 30;
    const cPct = macros?.carbs_pct ?? 40;
    const fPct = macros?.fat_pct ?? 30;

    wellnessHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background-color:#F2F6EE;border:1px solid #C9D8C7;border-radius:10px;">
        <tr>
          <td style="padding:14px 16px;">
            <div style="font-size:12px;font-weight:bold;color:#375534;text-transform:uppercase;margin-bottom:8px;">Daily Energy &amp; Macro Targets</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                ${wm.bmr_kcal ? `<td style="padding:4px 8px 4px 0;font-size:12px;color:#0F2A1D;"><strong>BMR:</strong> ${wm.bmr_kcal} kcal</td>` : ''}
                ${wm.estimated_daily_energy_kcal ? `<td style="padding:4px 8px;font-size:12px;color:#0F2A1D;"><strong>TDEE:</strong> ${wm.estimated_daily_energy_kcal} kcal</td>` : ''}
                ${wm.target_calories_kcal ? `<td style="padding:4px 0 4px 8px;font-size:12px;color:#375534;"><strong>Target:</strong> ${wm.target_calories_kcal} kcal/day</td>` : ''}
              </tr>
            </table>
            ${
              macros
                ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;border-radius:6px;overflow:hidden;">
                    <tr>
                      <td width="${pPct}%" style="background-color:#0F2A1D;height:10px;font-size:1px;line-height:1px;">&nbsp;</td>
                      <td width="${cPct}%" style="background-color:#6B9071;height:10px;font-size:1px;line-height:1px;">&nbsp;</td>
                      <td width="${fPct}%" style="background-color:#AEC3B0;height:10px;font-size:1px;line-height:1px;">&nbsp;</td>
                    </tr>
                  </table>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
                    <tr>
                      <td width="33%" style="font-size:12px;color:#0F2A1D;"><span style="color:#0F2A1D;font-weight:bold;">&#9632;</span> <strong>Protein:</strong> ${macros.protein_g}g (${pPct}%)</td>
                      <td width="34%" style="font-size:12px;color:#0F2A1D;"><span style="color:#6B9071;font-weight:bold;">&#9632;</span> <strong>Carbs:</strong> ${macros.carbs_g}g (${cPct}%)</td>
                      <td width="33%" style="font-size:12px;color:#0F2A1D;"><span style="color:#AEC3B0;font-weight:bold;">&#9632;</span> <strong>Fat:</strong> ${macros.fat_g}g (${fPct}%)</td>
                    </tr>
                  </table>`
                : ''
            }
          </td>
        </tr>
      </table>`;
  }

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;background-color:#FFFFFF;border:1px solid #C9D8C7;border-radius:14px;overflow:hidden;color:#0F2A1D;">
      <tr>
        <td style="background-color:#0F2A1D;padding:22px 24px;color:#F5F9EF;">
          <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#AEC3B0;font-weight:bold;">${esc(studio)}</div>
          <div style="font-size:22px;font-weight:800;margin-top:4px;color:#FFFFFF;">Body Composition &amp; Wellness Report</div>
          <div style="font-size:12px;color:#E3EED4;margin-top:6px;">
            Customer: <strong>${esc(customer.name)}</strong> &nbsp;·&nbsp; Coach: ${esc(coach.name)} &nbsp;·&nbsp; Date: ${esc(dateStr)}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-size:14px;color:#0F2A1D;margin-bottom:12px;">
            Hi <strong>${esc(customer.name)}</strong>, here is your latest wellness report:
          </div>
          <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#375534;margin-bottom:6px;">Primary Parameters</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 -4px 14px -4px;">
            <tr>${primaryCells}</tr>
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#E3EED4;border-left:4px solid #375534;border-radius:8px;margin-bottom:14px;">
            <tr>
              <td style="padding:10px 14px;font-size:12.5px;color:#0F2A1D;line-height:1.5;">
                <strong>Progress Summary:</strong> ${summaryLines.map(esc).join(' ')}
              </td>
            </tr>
          </table>
          <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#375534;margin-bottom:6px;">Other Body Parameters</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 -5px;">
            ${metricRows.join('')}
          </table>
          ${trendBarsHtml}
          ${wellnessHtml}
          ${
            coachNote.trim()
              ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;background-color:#F2F6EE;border:1px solid #C9D8C7;border-radius:10px;">
                  <tr>
                    <td style="padding:12px 14px;font-size:13px;color:#0F2A1D;line-height:1.5;">
                      <strong style="color:#375534;">Coach Note:</strong> ${esc(coachNote.trim())}
                    </td>
                  </tr>
                </table>`
              : ''
          }
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #C9D8C7;padding-top:14px;">
            <tr>
              <td style="font-size:12px;color:#0F2A1D;line-height:1.6;">
                Warm regards,<br/>
                <strong>${esc(coach.name)}</strong> — ${esc(studio)}
                ${coach.phone ? `<br/>Phone: ${esc(coach.phone)}` : ''}
                ${coach.email ? `<br/>Email: ${esc(coach.email)}` : ''}
              </td>
            </tr>
            <tr>
              <td style="padding-top:10px;font-size:10.5px;color:#4A6650;line-height:1.4;">
                ${esc(DISCLAIMER)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`.trim();
}

export function buildReportEmailDraft(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
}): { to: string; subject: string; body: string } {
  const { coach, customer, latest, previous, wellness, coachNote = '', reportType } = params;
  const { deltas, summaryLines } = compareReadings(latest, previous);
  const dateStr = latest?.measured_at?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const studio = coach.businessName || 'HerbaRAJ Wellness Studio';

  const subject =
    reportType === 'certificate'
      ? `${studio}: Best Progress Recognition for ${customer.name} (${dateStr})`
      : `${studio}: Wellness & Body Composition Report — ${customer.name} (${dateStr})`;

  const lines: string[] = [];
  lines.push(`Hi ${customer.name},`);
  lines.push('');

  if (reportType === 'certificate') {
    lines.push(
      `Congratulations! Here is your Best Progress Recognition from ${studio} (${dateStr}) for your dedication toward ${customer.goal || 'your daily wellness goals'}.`
    );
    lines.push('');
    lines.push('Progress Highlights:');
    summaryLines.forEach((l) => lines.push(`- ${l}`));
  } else {
    const primary = getPrimaryParameters(customer, latest, deltas, wellness);
    lines.push(`Here is your latest Wellness & Body Composition Report:`);
    lines.push('');
    lines.push('PRIMARY PARAMETERS:');
    lines.push(`- Age: ${primary.ageText}`);
    if (primary.dobText) lines.push(`- DOB: ${primary.dobText}`);
    lines.push(`- Weight: ${primary.weightText}${primary.weightDeltaText ? ` (${primary.weightDeltaText})` : ''}`);
    lines.push(`- BMR: ${primary.bmrText}`);
    lines.push(`- Updated Date: ${primary.updatedDate}`);
    lines.push('');

    if (summaryLines.length > 0) {
      lines.push('PROGRESS SUMMARY:');
      summaryLines.forEach((l) => lines.push(`- ${l}`));
      lines.push('');
    }

    const metricLines = getSecondaryMetricSpecs(latest)
      .filter((spec) => latest && latest[spec.field] != null && latest[spec.field] !== '')
      .map((spec) => {
        const val = latest![spec.field];
        const delta = deltas[spec.field];
        const deltaText =
          typeof delta === 'number' && delta !== 0
            ? ` (${delta > 0 ? '+' : ''}${delta} ${spec.unit} vs prev)`.replace(/\s+\)/g, ')')
            : '';
        return `- ${spec.label}: ${val} ${spec.unit}`.trim() + deltaText;
      });

    if (metricLines.length > 0) {
      lines.push('OTHER PARAMETERS:');
      lines.push(...metricLines);
      lines.push('');
    }

    if (wellness?.metrics) {
      const wm = wellness.metrics;
      const calcParts: string[] = [];
      if (wm.bmr_kcal) calcParts.push(`BMR: ${wm.bmr_kcal} kcal`);
      if (wm.estimated_daily_energy_kcal)
        calcParts.push(`TDEE: ${wm.estimated_daily_energy_kcal} kcal`);
      if (wm.target_calories_kcal)
        calcParts.push(`Target: ${wm.target_calories_kcal} kcal/day`);
      if (wm.macros) {
        calcParts.push(
          `Macros: Protein ${wm.macros.protein_g}g (${wm.macros.protein_pct}%) · Carbs ${wm.macros.carbs_g}g (${wm.macros.carbs_pct}%) · Fat ${wm.macros.fat_g}g (${wm.macros.fat_pct}%)`
        );
      }
      if (calcParts.length > 0) {
        lines.push('Wellness & Macro Estimates:');
        calcParts.forEach((p) => lines.push(`- ${p}`));
        lines.push('');
      }
    }
  }

  if (coachNote.trim()) {
    lines.push(`Coach Note: ${coachNote.trim()}`);
    lines.push('');
  }

  lines.push('Warm regards,');
  lines.push(`${coach.name} — ${studio}`);
  if (coach.phone) lines.push(`Phone: ${coach.phone}`);
  if (coach.email) lines.push(`Email: ${coach.email}`);
  lines.push('');
  lines.push(`Note: ${DISCLAIMER}`);

  return {
    to: (customer.email || '').trim(),
    subject,
    body: lines.join('\n'),
  };
}

