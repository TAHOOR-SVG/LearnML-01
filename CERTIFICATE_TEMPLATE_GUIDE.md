# Certificate Template & PDF Generation Guide

## 1. Layout & Format

- **Engine**: `jsPDF` pure vector PDF generator (`src/server/exam/certificatePdf.ts`)
- **Page Dimensions**: A4 Landscape (`297 × 210 mm`, `841.89 × 595.28 pt`)
- **Template Version**: `v1.0.0`
- **Palette**: Museum ivory (`#FFFEF9`), deep navy (`#14213D`), forest emerald (`#075447`), antique gold (`#B68A35`), champagne gold (`#D9BD82`), slate (`#475569`)

---

## 2. Visual Structure

1. **Borders & Background**: Faint mathematical micro-grid, soft neural-network flank watermarks, triple-nested forest/gold/champagne borders, and architectural corner L-brackets.
2. **Header**: Pure vector LearnML open-book & spark emblem, `LearnML` wordmark, and `SEE IT. UNDERSTAND IT. BUILD IT.` strapline.
3. **Typography & Scaling**:
   - Recipient name auto-scales downward from `36pt` to `18pt` to fit long names without clipping.
   - Standard PDF fonts safely encode WinAnsi / Latin-1 accents and fall back via NFKD transliteration for extended scripts so no corrupted glyphs render.
4. **Signatory & Seal**:
   - Bottom-left: `Mulla Tahoor Irfan`, `Creator & Developer, LearnML`, `Certificate ID`, `Verification ID`, `Template v1.0.0` (no fabricated handwritten signature).
   - Bottom-center: Vector circular `LEARNML / VERIFIED COMPLETION` seal with gold ribbons.
5. **QR Verification Code**:
   - Bottom-right: `QRCode.toBuffer` PNG generated at Error Correction Level `H`, `margin: 4` modules quiet zone, crisp black-on-white inside a dedicated white frame linking to `https://ml-learn.netlify.app/verify/{verificationId}`.
6. **Sample Watermark Mode**:
   - `isSample: true` adds a translucent diagonal `SAMPLE` stamp and `SAMPLE DEMONSTRATION ONLY` top ribbon without obscuring the QR code.
   - Generated artifact: `/sample-certificate-demo.pdf` (`Mulla Tahoor Irfan`, `94%`).
7. **PNG Export**:
   - Client gallery (`/certificates/my-certificates`) renders a crisp `1754 × 1240 px` landscape PNG canvas download and shares only `LearnML_Certificate_<Name>_<ID>.pdf/.png`.
