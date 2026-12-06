import Link from "next/link";
export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <div className="text-5xl font-bold text-brand-600">404</div>
      <p className="muted">This page does not exist.</p>
      <Link href="/" className="btn-primary">Go home</Link>
    </div>
  );
}
