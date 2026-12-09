import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Mic,
  Camera,
  FileText,
  ShieldCheck,
  Target,
} from 'lucide-react';

interface DocumentationSubPageProps {
  onBack: () => void;
}

export const DocumentationSubPage: React.FC<DocumentationSubPageProps> = ({ onBack }) => {
  return (
    <div className="h-full flex flex-col bg-[#F2F6EE] text-[#0F2A1D] rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5">
      {/* Sub-page Header with Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#C9D8C7]">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-bold text-[#0F2A1D] hover:bg-[#E3EED4] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#375534]" />
            Back to Settings
          </button>
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#375534]" />
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F2A1D]">
                HerbaRAJ Documentation &amp; Quick-Start Guide
              </h1>
            </div>
            <p className="text-xs text-[#4A6650] mt-0.5">
              <strong>HerbaRAJ</strong> aka <strong>Herba</strong> (<em>Real-time Assistance &amp; Journal</em>) &mdash; high-level handbook covering every workflow, voice command, metrics chart, report, and privacy control.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-[#375534] bg-[#E3EED4]/80 border border-[#C9D8C7] px-2.5 py-1 rounded-lg">
          Coach Handbook
        </span>
      </div>

      {/* 1. Workspace Overview */}
      <section className="rounded-2xl bg-white border border-[#C9D8C7] p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#0F2A1D]">
          1. Workspace Overview &amp; Navigation
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#F2F6EE] border border-[#DCE5DC] p-3.5">
            <div className="font-bold text-[#0F2A1D]">Home (Herba Voice &amp; Chat)</div>
            <p className="text-[#4A6650] mt-1 leading-relaxed">
              Your live AI wellness co-pilot. Talk naturally (English or Tamil), type commands, or attach smart-scale screenshots for instant Vision extraction.
            </p>
          </div>
          <div className="rounded-xl bg-[#F2F6EE] border border-[#DCE5DC] p-3.5">
            <div className="font-bold text-[#0F2A1D]">Customers Hub (Directory · Metrics · Insights)</div>
            <p className="text-[#4A6650] mt-1 leading-relaxed">
              Manage client profiles, DOB, and Photo Studio in <strong>Directory</strong>; track 16 scale metrics, Overall Progress Graph &amp; macros in <strong>Metrics</strong>; review weekly KPIs &amp; Best Progress in <strong>Insights</strong>.
            </p>
          </div>
          <div className="rounded-xl bg-[#F2F6EE] border border-[#DCE5DC] p-3.5">
            <div className="font-bold text-[#0F2A1D]">Reports, Follow-ups &amp; Catalog</div>
            <p className="text-[#4A6650] mt-1 leading-relaxed">
              Generate focused primary-metric reports &amp; certificates, manage scheduled check-ins, and search verified US/India Herbalife product catalogs &amp; Fitness Manual science.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Autonomous Voice Commands */}
      <section className="rounded-2xl bg-white border border-[#C9D8C7] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-[#375534]" />
          <h2 className="text-sm font-extrabold text-[#0F2A1D]">
            2. Hands-Free Voice &amp; Chat Automation
          </h2>
        </div>
        <p className="text-xs text-[#4A6650]">
          Tap the microphone on Home (or type in the command bar) and tell Herba what to do. Herba executes tasks autonomously across your workspace:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/40 p-3.5 space-y-1">
            <div className="font-bold text-[#375534]">Update Metrics &amp; 5-Second Spotlight</div>
            <p className="text-[#0F2A1D] font-medium">
              &ldquo;Update Ravi&apos;s weight to 70 kg, BMR 1850&rdquo; · &ldquo;Show Suganthi&apos;s metrics.&rdquo;
            </p>
            <p className="text-[11px] text-[#4A6650]">
              Syncs profile and today&apos;s reading immediately and flashes a 5-second floating metrics window (hover or Pin to keep open).
            </p>
          </div>
          <div className="rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/40 p-3.5 space-y-1">
            <div className="font-bold text-[#375534]">WhatsApp Reminders &amp; Reports (Free)</div>
            <p className="text-[#0F2A1D] font-medium">
              &ldquo;WhatsApp Priya her progress report&rdquo; · &ldquo;Send Ravi a WhatsApp follow-up reminder.&rdquo;
            </p>
            <p className="text-[11px] text-[#4A6650]">
              Formats WhatsApp text with automatic +91 (configurable) country code, PNG card download/copy, PDF export, and 1-tap pre-filled WhatsApp launch.
            </p>
          </div>
          <div className="rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/40 p-3.5 space-y-1">
            <div className="font-bold text-[#375534]">Gmail Reports, Certificates &amp; PDF/PNG</div>
            <p className="text-[#0F2A1D] font-medium">
              &ldquo;Load Ravi&apos;s report into Gmail&rdquo; · &ldquo;Show Suganthi&apos;s report&rdquo; · &ldquo;Export Ravi&apos;s report as PDF.&rdquo;
            </p>
            <p className="text-[11px] text-[#4A6650]">
              Opens Reports, exports PDF/PNG, or pre-fills To, Subject, and Graphical Report Body straight into Gmail Compose.
            </p>
          </div>
          <div className="rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/40 p-3.5 space-y-1">
            <div className="font-bold text-[#375534]">Lecture Time, Follow-ups &amp; Self-Help</div>
            <p className="text-[#0F2A1D] font-medium">
              &ldquo;Lecture time on liver health&rdquo; · &ldquo;Remind me of follow-ups&rdquo; · &ldquo;What can HerbaRAJ do?&rdquo;
            </p>
            <p className="text-[11px] text-[#4A6650]">
              Delivers 3–5 minute chaptered wellness/first-aid talks, manages check-ins, or guides you through any HerbaRAJ feature step by step.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Photos, Metrics & Reports */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <section className="rounded-2xl bg-white border border-[#C9D8C7] p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2A1D]">
            <Camera className="w-4 h-4 text-[#375534]" />
            3. Customer Photos Studio
          </div>
          <ul className="text-xs text-[#4A6650] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              Open <strong>Customers → Photos</strong> on any client card (or click their avatar).
            </li>
            <li>
              Upload a <strong>Desktop / Profile Picture</strong>, a starting <strong>Body Before Picture</strong>, and date-stamped <strong>After Pictures</strong>.
            </li>
            <li>
              Compare transformation with <strong>Side-by-Side</strong> view or the interactive <strong>Split Slider</strong> across any logged date.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-white border border-[#C9D8C7] p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2A1D]">
            <Target className="w-4 h-4 text-[#375534]" />
            4. Metrics &amp; Overall Progress
          </div>
          <ul className="text-xs text-[#4A6650] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong>Ideal Weight</strong> is automatically calculated as <strong>Height (cm) &minus; 100</strong>.
            </li>
            <li>
              The <strong>Overall Progress Graph</strong> plots progress % (Y-axis) across months like <strong>Oct/&apos;26</strong> (X-axis), adapting automatically for <strong>Weight Loss</strong> or <strong>Weight Gain</strong> goals.
            </li>
            <li>
              Import smart-scale screenshots or enter 16 body-composition metrics manually.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-white border border-[#C9D8C7] p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2A1D]">
            <FileText className="w-4 h-4 text-[#375534]" />
            5. Focused Client Reports
          </div>
          <ul className="text-xs text-[#4A6650] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              Every report leads with <strong>Primary Parameters</strong> on top: <strong>Age</strong>, <strong>DOB (optional)</strong>, <strong>Weight (kg)</strong>, <strong>BMR</strong>, and <strong>Updated Date</strong>.
            </li>
            <li>
              <strong>Other Body Parameters</strong>, optional Before vs. After photos, trend graphs, and calorie/macro targets appear cleanly below.
            </li>
            <li>
              Export as <strong>PDF</strong>, download as <strong>PNG</strong>, save snapshots to Cloud, or email via <strong>Gmail</strong>.
            </li>
          </ul>
        </section>
      </div>

      {/* 6. Privacy & Security */}
      <section className="rounded-2xl bg-[#E3EED4]/70 border border-[#6B9071]/50 p-4 sm:p-5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2A1D]">
          <ShieldCheck className="w-4 h-4 text-[#375534]" />
          6. Privacy Isolation, Customer Intro Mode &amp; Cloud Sync
        </div>
        <p className="text-xs text-[#0F2A1D] leading-relaxed">
          <strong>Strict Multi-Coach Isolation:</strong> Every coach account has its own private Firebase Firestore space (<code className="text-[11px] bg-white/80 px-1 rounded">/coaches/&#123;your-uid&#125;</code>). One coach can never see another coach&apos;s customers, photos, readings, or Herba AI memory. When sitting beside a new prospect, tap <strong>Introduce</strong> on Home to activate <strong>Customer Intro Mode</strong> — it locks all other customer records while Herba politely obtains consent and drafts the new client profile for your review.
        </p>
      </section>
    </div>
  );
};
