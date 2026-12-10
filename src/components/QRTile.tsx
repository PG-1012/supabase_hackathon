import { QRCodeSVG } from 'qrcode.react';

/** White tile so phone cameras read it reliably on a dark projector. */
export default function QRTile({ url, width }: { url: string; width: string }) {
  return (
    <div className="shrink-0 rounded-[1.5rem] bg-white p-[4%] shadow-[0_0_60px_-10px_rgb(255_90_31/0.6)]" style={{ width }}>
      <QRCodeSVG value={url} size={512} level="M" fgColor="#0c0910" bgColor="#ffffff" style={{ width: '100%', height: 'auto', display: 'block' }} />
    </div>
  );
}
