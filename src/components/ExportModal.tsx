import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, X } from 'lucide-react';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

const IFRAME_SNIPPET = `<iframe
  src="/luyen-go-phim/keylab-tinhoc.html"
  title="KeyLab Tin Học — Luyện gõ 10 ngón & Typing Runner"
  style="width:100%;height:860px;border:1px solid #dfdfd9;border-radius:16px;"
  loading="lazy"
></iframe>`;

export function ExportModal({ open, onClose }: ExportModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(IFRAME_SNIPPET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#18181b]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-[#dfdfd9] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ecece7]">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-[#18181b]">
              Đóng gói tải lên trang web Tin học
            </h2>
            <p className="text-xs text-[#71717a] mt-0.5">
              Hoạt động độc lập, không cần cài đặt máy chủ hay thư viện ngoài.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tải gói web"
            className="w-8 h-8 rounded-lg text-[#52525b] hover:bg-[#f2f2ee] hover:text-[#18181b] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Option 1: Single standalone HTML file */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#f7f7f4] border border-[#e5e5df]">
            <div className="flex items-start gap-3 min-w-0">
              <FileCode2 className="w-5 h-5 text-[#ea580c] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#18181b]">
                  Bản 1 file HTML duy nhất
                </p>
                <p className="text-xs text-[#52525b] mt-0.5">
                  Tải thẳng <span className="font-mono-tech">keylab-tinhoc.html</span> lên host hoặc mở trực tiếp offline trong phòng máy.
                </p>
              </div>
            </div>
            <a
              href="./downloads/keylab-tinhoc.html"
              download="keylab-tinhoc.html"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ea580c] hover:bg-[#d14c08] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Tải .html
            </a>
          </div>

          {/* Option 2: Complete ZIP package with guide */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#f7f7f4] border border-[#e5e5df]">
            <div className="flex items-start gap-3 min-w-0">
              <FolderArchive className="w-5 h-5 text-[#18181b] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#18181b]">
                  Gói ZIP hoàn chỉnh cho website
                </p>
                <p className="text-xs text-[#52525b] mt-0.5">
                  Gồm <span className="font-mono-tech">index.html</span>, file mẫu nhúng và hướng dẫn WordPress, Google Sites, cPanel.
                </p>
              </div>
            </div>
            <a
              href="./downloads/keylab-tinhoc-web.zip"
              download="keylab-tinhoc-web.zip"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18181b] hover:bg-[#27272a] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Tải .zip
            </a>
          </div>

          {/* Option 3: Copy responsive iframe snippet */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#18181b]">
                Mã nhúng iframe vào bài giảng
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#ea580c] hover:text-[#c2410c] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Đã sao chép
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Sao chép mã
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-[#181a1f] text-[#e4e6ec] font-mono-tech text-[11px] leading-relaxed overflow-x-auto select-all">
              {IFRAME_SNIPPET}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
