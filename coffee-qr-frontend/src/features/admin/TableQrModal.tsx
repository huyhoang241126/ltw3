import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Coffee, Download, ExternalLink, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DiningTable } from '../../types/table';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { env, SHOP_NAME } from '../../utils/env';

interface TableQrModalProps {
  table: DiningTable | null;
  onClose: () => void;
}

export function TableQrModal({ table, onClose }: TableQrModalProps) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  if (!table) return null;

  const qrUrl = `${env.publicOrigin}/t/${table.id}?s=${encodeURIComponent(table.qrSecret)}`;
  const localPath = `/t/${table.id}?s=${encodeURIComponent(table.qrSecret)}`;

  const downloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `qr-ban-${table.code}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <Modal
      open={table !== null}
      onClose={onClose}
      title={`Mã QR · Bàn ${table.code}`}
      size="sm"
      footer={
        <>
          <Link
            to={localPath}
            onClick={onClose}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-coffee-300 px-3 text-sm font-semibold text-coffee-800 hover:bg-coffee-100 dark:border-stone-700 dark:text-stone-100"
          >
            <ExternalLink className="size-4" aria-hidden /> Mở thử
          </Link>
          <Button variant="secondary" onClick={downloadPng} icon={<Download className="size-4" aria-hidden />}>
            Tải PNG
          </Button>
          <Button onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>
            In thẻ QR
          </Button>
        </>
      }
    >
      {/* Vùng .print-area: khi bấm In, CSS @media print chỉ hiển thị thẻ này */}
      <div className="print-area">
        <div className="mx-auto flex max-w-xs flex-col items-center gap-3 rounded-2xl border-2 border-coffee-600 bg-white p-6 text-center text-stone-900">
          <div className="flex items-center gap-2 text-coffee-700">
            <Coffee className="size-6" aria-hidden />
            <span className="text-lg font-extrabold">{SHOP_NAME}</span>
          </div>
          <p className="text-3xl font-black tracking-wide">BÀN {table.code}</p>
          <div ref={canvasWrapRef} className="rounded-xl bg-white p-2 ring-1 ring-stone-200">
            <QRCodeCanvas value={qrUrl} size={220} level="M" includeMargin />
          </div>
          <p className="text-xs font-medium text-stone-600">Quét mã QR bằng điện thoại để xem thực đơn &amp; gọi món</p>
          <p className="no-print break-all rounded-lg bg-stone-100 px-2 py-1 font-mono text-[11px] text-stone-600">
            {qrUrl}
          </p>
        </div>
      </div>
    </Modal>
  );
}
