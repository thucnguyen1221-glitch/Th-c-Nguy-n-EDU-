import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build as esbuild } from 'esbuild';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'public', 'downloads');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/**
 * Pure-Node ZIP archive builder (no external `zip` binary needed).
 * Creates a standard PKZIP archive compatible with Windows, macOS, Linux, and cPanel File Manager.
 */
function createZipBuffer(entries) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }

  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(dataBuf, { level: 9 });
    const crc = crc32(dataBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function run() {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('dist/index.html not found. Run `npm run build` first.');
  }

  let html = fs.readFileSync(indexHtmlPath, 'utf8');

  // 1. Inline all compiled CSS stylesheets
  const cssRegex = /<link\s+[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*\/?>/g;
  html = html.replace(cssRegex, (_match, href) => {
    const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '');
    const cssPath = path.join(distDir, cleanHref);
    if (!fs.existsSync(cssPath)) return '';
    const cssContent = fs.readFileSync(cssPath, 'utf8');
    return `<style>${cssContent}</style>`;
  });

  // 2. Inline compiled JS as classic IIFE (runs on https://, http://, AND file:// offline!)
  const scriptRegex = /<script\s+[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g;
  const scriptMatches = [...html.matchAll(scriptRegex)];

  for (const m of scriptMatches) {
    const [fullTag, src] = m;
    const cleanSrc = src.replace(/^\.\//, '').replace(/^\//, '');
    const jsPath = path.join(distDir, cleanSrc);
    if (!fs.existsSync(jsPath)) continue;

    const bundled = await esbuild({
      entryPoints: [jsPath],
      bundle: true,
      format: 'iife',
      minify: true,
      target: ['es2020'],
      write: false,
    });

    const jsCode = bundled.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const inlineScript = `<script>window.__KEYLAB_STANDALONE__=true;${jsCode}</script>`;
    html = html.replace(fullTag, '');
    html = html.replace('</body>', `${inlineScript}\n</body>`);
  }

  ensureDir(outDir);

  const standaloneFile = path.join(outDir, 'keylab-tinhoc.html');
  fs.writeFileSync(standaloneFile, html, 'utf8');

  // Also write a copy into dist/ so both dev and production builds serve it
  const distDownloadsDir = path.join(distDir, 'downloads');
  ensureDir(distDownloadsDir);
  fs.writeFileSync(path.join(distDownloadsDir, 'keylab-tinhoc.html'), html, 'utf8');

  // 3. Create embed example & Vietnamese guide for ZIP package
  const embedHtml = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ví dụ nhúng KeyLab Tin Học vào trang web</title>
    <style>
      body { margin: 0; font-family: system-ui, sans-serif; background: #f5f5f4; color: #18181b; }
      .wrap { max-width: 1380px; margin: 24px auto; padding: 0 16px; }
      iframe {
        width: 100%;
        height: 860px;
        border: 1px solid #dfdfd9;
        border-radius: 16px;
        background: #f2f2ef;
      }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h2>Thực hành Luyện gõ 10 ngón &amp; Typing Runner</h2>
      <iframe
        src="./index.html"
        title="KeyLab Tin Học — Luyện gõ phím cơ"
        loading="lazy"
        allow="autoplay"
      ></iframe>
    </div>
  </body>
</html>
`;

  const readmeTxt = `KEYLAB TIN HỌC — HƯỚNG DẪN TẢI LÊN TRANG WEB
=================================================

Gói này bao gồm:
1. index.html       : Phiên bản hoàn chỉnh đóng gói trong 1 file duy nhất (tự chứa toàn bộ giao diện, bàn phím cơ ANSI 104/TKL, âm thanh switch và trò chơi Typing Runner). Không cần cài đặt thư viện hay máy chủ.
2. embed-iframe.html: File mẫu cách nhúng vào một trang bài giảng sẵn có bằng thẻ <iframe>.

CÁCH SỬ DỤNG:

• Cách 1 — Tải lên Hosting / cPanel / GitHub Pages / Vercel / Netlify:
  - Tạo thư mục ví dụ "/luyen-go-phim/" trên trang web Tin học của bạn.
  - Tải file "index.html" vào thư mục đó.
  - Truy cập: https://trangwebcuaban.com/luyen-go-phim/

• Cách 2 — Nhúng vào bài viết WordPress / Blogger / Moodle / Google Sites:
  - Tải file "index.html" (hoặc đổi tên thành "keylab-tinhoc.html") lên thư mục media/public của website.
  - Dán đoạn mã sau vào khối HTML tùy chỉnh (Custom HTML):

    <iframe
      src="/luyen-go-phim/index.html"
      title="KeyLab Tin Học"
      style="width:100%;height:860px;border:1px solid #dfdfd9;border-radius:16px;"
      loading="lazy"
    ></iframe>

• Cách 3 — Mở trực tiếp không cần Internet (Phòng máy Tin học):
  - Chỉ cần nhấp đúp mở file "index.html" bằng Chrome, Edge hoặc Cốc Cốc.
  - Lưu ý: Phông chữ sẽ tự động dùng font hệ thống nếu máy không có mạng.

Mẹo thêm tham số URL:
- Mở thẳng chế độ Vượt chướng ngại vật: index.html?mode=runner
`;

  const zipBuf = createZipBuffer([
    { name: 'keylab-tinhoc/index.html', content: html },
    { name: 'keylab-tinhoc/embed-iframe.html', content: embedHtml },
    { name: 'keylab-tinhoc/HUONG-DAN.txt', content: readmeTxt },
  ]);

  const zipPath = path.join(outDir, 'keylab-tinhoc-web.zip');
  fs.writeFileSync(zipPath, zipBuf);
  fs.writeFileSync(path.join(distDownloadsDir, 'keylab-tinhoc-web.zip'), zipBuf);

  const htmlKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  const zipKb = (zipBuf.length / 1024).toFixed(1);
  console.log(`Packaged standalone HTML (${htmlKb} KB) -> public/downloads/keylab-tinhoc.html`);
  console.log(`Packaged web ZIP (${zipKb} KB) -> public/downloads/keylab-tinhoc-web.zip`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
