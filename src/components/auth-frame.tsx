import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { IdentityArt, PassSerial } from "@/components/identity-art";

export function AuthFrame({ children, featured = false }: { children: ReactNode; featured?: boolean }) {
  return (
    <div className="auth-layout">
      <main className="auth-main" id="main-content">
        <aside className="auth-story" aria-label="HFLive 统一账号">
          <Link className="brand" href="/" aria-label="HFLive Auth 首页">
            <BrandMark />
            <span>
              HFLive <span className="brand-suffix">Auth</span>
            </span>
          </Link>
          <IdentityArt />
          <div className="ticket-stub">
            <span aria-hidden="true">
              HFLIVE
              <br />
              IDENTITY PASS
            </span>
            <PassSerial />
          </div>
        </aside>
        <section className={featured ? "auth-card sign-in" : "auth-card"}>
          {featured && (
            <p className="eyebrow" lang="en">
              Member access
            </p>
          )}
          {children}
        </section>
      </main>
    </div>
  );
}
