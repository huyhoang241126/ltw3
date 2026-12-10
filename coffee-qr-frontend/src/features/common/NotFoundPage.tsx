import { Link } from 'react-router-dom';
import { MapPinOff } from 'lucide-react';
import { StatusPage } from './StatusPage';

export function NotFoundPage() {
  return (
    <StatusPage
      icon={<MapPinOff className="size-10" aria-hidden />}
      title="404 · Không tìm thấy trang"
      description="Đường dẫn bạn mở không tồn tại hoặc đã bị thay đổi."
      action={
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-xl bg-coffee-600 px-5 font-semibold text-white hover:bg-coffee-700"
        >
          Về trang chủ
        </Link>
      }
    />
  );
}
