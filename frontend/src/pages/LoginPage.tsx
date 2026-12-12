import { Link } from 'react-router-dom'

export function LoginPage() {
  return (
    <main className="mx-auto mt-16 max-w-md px-5">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-semibold">Đăng nhập SupplyFlow</h1>
        <p className="mt-2 text-slate-600">
          Tính năng đăng nhập đang được phát triển.
        </p>
        <Link
          className="mt-5 inline-block text-teal-800 underline"
          to="/dashboard"
        >
          Về trang tổng quan
        </Link>
      </section>
    </main>
  )
}
