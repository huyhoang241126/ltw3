/** ProblemDetail chuẩn RFC 7807 / RFC 9457 thống nhất trên toàn bộ backend services */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
}

/** Lỗi đã chuẩn hóa mà toàn bộ UI sử dụng. status = 0 khi lỗi mạng */
export interface ApiError {
  status: number;
  title: string;
  message: string;
}
