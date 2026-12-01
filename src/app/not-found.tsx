import Link from "next/link";
export default function NotFound() {
  return <div className="py-20 text-center"><h1 className="text-2xl font-bold">404</h1><Link href="/" className="text-brand-700">Home</Link></div>;
}
