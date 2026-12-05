// Renders public/og-image.png (1200×630) for link previews. Run: node scripts/og-image.mjs
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f6f8f8"/>
  <rect x="0" y="0" width="1200" height="10" fill="#0f766e"/>
  <g transform="translate(96 100) scale(0.42)">
    <rect width="512" height="512" rx="112" fill="#0f766e"/>
    <circle cx="256" cy="150" r="46" fill="#ade4dc"/>
    <path d="M120 222h272a16 16 0 0 1 16 17c-6 92-62 157-152 157S110 331 104 239a16 16 0 0 1 16-17z" fill="#fff"/>
    <rect x="150" y="258" width="212" height="18" rx="9" fill="#d6f2ee"/>
    <rect x="196" y="404" width="120" height="22" rx="11" fill="#fff"/>
  </g>
  <text x="96" y="420" font-family="Helvetica, Arial, sans-serif" font-size="76" font-weight="700" fill="#14211f">SalaryPots</text>
  <text x="96" y="486" font-family="Helvetica, Arial, sans-serif" font-size="38" fill="#4a5856">Split your salary into pots. Private, offline, free.</text>
  <text x="96" y="560" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="#0f766e">By Yousaf Hamza</text>
  <g font-family="Helvetica, Arial, sans-serif">
    <rect x="760" y="120" width="344" height="96" rx="20" fill="#fff" stroke="#e3e8e7"/>
    <text x="788" y="160" font-size="22" fill="#5f6d6b">Daily spend</text>
    <text x="788" y="196" font-size="28" font-weight="700" fill="#14211f">AED 1,840.00</text>
    <rect x="760" y="232" width="344" height="96" rx="20" fill="#fff" stroke="#e3e8e7"/>
    <text x="788" y="272" font-size="22" fill="#5f6d6b">Send home</text>
    <text x="788" y="308" font-size="28" font-weight="700" fill="#14211f">₹ 45,000.00</text>
    <rect x="760" y="344" width="344" height="96" rx="20" fill="#fff" stroke="#e3e8e7"/>
    <text x="788" y="384" font-size="22" fill="#5f6d6b">Vacation</text>
    <text x="788" y="420" font-size="28" font-weight="700" fill="#14211f">AED 3,200.00</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile(new URL('../public/og-image.png', import.meta.url).pathname);
