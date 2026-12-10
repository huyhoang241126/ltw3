import { useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, QrCode, SearchX } from 'lucide-react';
import { useOpenTableSession } from '../../hooks/useTableSession';
import { StatusPage } from '../common/StatusPage';
import { Button } from '../../components/ui/Button';
import { errorMessage, errorStatus } from '../../utils/problemDetail';

/** /t/:tableId?s=<qrSecret>: mở phiên bàn khi khách quét QR */
export function OpenSessionPage() {
  const { tableId: rawId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const tableId = Number(rawId);
  const secret = params.get('s')?.trim() ?? '';
  const valid = Number.isInteger(tableId) && tableId > 0 && secret !== '';
  const openSession = useOpenTableSession();
  const startedFor = useRef<string | null>(null);
  const { mutate } = openSession;

  const start = () =>
    mutate(
      { tableId, qrSecret: secret },
      { onSuccess: () => navigate(`/t/${tableId}/menu`, { replace: true }) },
    );

  useEffect(() => {
    const key = `${tableId}:${secret}`;
    // Chặn gọi 2 lần do React StrictMode
    if (!valid || startedFor.current === key) return;
    startedFor.current = key;
    mutate({ tableId, qrSecret: secret }, { onSuccess: () => navigate(`/t/${tableId}/menu`, { replace: true }) });
  }, [valid, tableId, secret, mutate, navigate]);

  // Backend chỉ kiểm tra secret khi body có qr_secret → frontend tự chặn khi thiếu s
  if (!valid) return <InvalidQr />;

  if (openSession.isError) {
    const status = errorStatus(openSession.error);
    if (status === 403) return <InvalidQr />;
    if (status === 404 || status === 400)
      return (
        <StatusPage
          icon={<SearchX className="size-10" aria-hidden />}
          title="Bàn không tồn tại"
          description="Mã QR này không ứng với bàn nào trong quán. Vui lòng gọi nhân viên."
        />
      );
    return (
      <StatusPage
        title="Không mở được phiên bàn"
        description={errorMessage(openSession.error)}
        action={<Button onClick={start}>Thử lại</Button>}
      />
    );
  }

  return (
    <StatusPage
      icon={<Loader2 className="size-10 animate-spin" aria-hidden />}
      title="Đang mở bàn..."
      description="Đang kiểm tra mã QR, vui lòng chờ trong giây lát."
    />
  );
}

function InvalidQr() {
  return (
    <StatusPage
      icon={<QrCode className="size-10" aria-hidden />}
      title="Mã QR không hợp lệ"
      description="Mã QR không hợp lệ, vui lòng gọi nhân viên."
    />
  );
}
