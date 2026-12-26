import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function PageBackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="page-back-link" href={href} aria-label={label} title={label}>
      <ArrowLeft size={20} aria-hidden="true" />
    </Link>
  );
}
