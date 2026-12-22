import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileArchive, FileImage, FileText, ShieldAlert } from 'lucide-react';

const OWNER_FILES = [
  {
    name: 'Learnbit-Certificate-Preview.pdf',
    label: 'Download Sample PDF',
    desc: 'Vector A4 Landscape preview PDF (v3.0.0) generated outside dist/.',
    href: '/__dev/owner-review/Learnbit-Certificate-Preview.pdf',
    icon: FileText,
  },
  {
    name: 'Learnbit-Certificate-Preview.png',
    label: 'Download Sample PNG',
    desc: 'Rasterized preview image (2339×1654) for quick visual inspection.',
    href: '/__dev/owner-review/Learnbit-Certificate-Preview.png',
    icon: FileImage,
  },
  {
    name: 'Learnbit-Owner-Review.zip',
    label: 'Download Owner Review ZIP',
    desc: 'Combined bundle containing certificate preview assets outside dist/.',
    href: '/__dev/owner-review/Learnbit-Owner-Review.zip',
    icon: FileArchive,
  },
];

export const OwnerReviewPage: React.FC = () => {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <div className="max-w-[760px] mx-auto py-8 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6842FA] hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to Learnbit</span>
      </Link>

      <section className="bg-white rounded-[22px] border border-[#E4E0F0] p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-amber-700" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-800 font-bold">
              Development Only · Excluded From Production
            </p>
            <h1 className="font-serif text-3xl text-[#141329]">Owner Certificate Review Assets</h1>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              These sample assets live outside the production <code className="font-mono text-xs">dist/</code> directory and are served exclusively when running locally in development mode.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 pt-2">
          {OWNER_FILES.map((file) => {
            const Icon = file.icon;
            return (
              <div
                key={file.name}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[14px] border border-[#E4E0F0] bg-[#FCFAF6] p-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Icon className="w-5 h-5 text-[#6842FA] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141329] truncate">{file.name}</p>
                    <p className="text-xs text-[#5C5A76]">{file.desc}</p>
                  </div>
                </div>
                <a
                  href={file.href}
                  download={file.name}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-[10px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{file.label}</span>
                </a>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
