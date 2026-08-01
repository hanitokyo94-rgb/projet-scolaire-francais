export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export function sendSuccess<T>(res: any, data: T, status = 200) {
  return res.status(status).json({
    success: true,
    data,
  });
}
