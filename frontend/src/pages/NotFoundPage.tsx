import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Không tìm thấy trang</h1>
      <Link
        className="mt-4 inline-block text-teal-800 underline"
        to="/dashboard"
      >
        Về trang tổng quan
      </Link>
    </>
  )
}
