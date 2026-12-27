"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { MobileNavigation } from "@/components/MobileNavigation";

export function SiteHeader({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href.startsWith("/#")) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="site-header">
      <div className="page-width header-inner">
        <Link className="wordmark" href="/" aria-label="Commonplace home"><span className="brand-symbol" aria-hidden="true">c</span><span>commonplace<span className="brand-period">.</span></span></Link>
        <nav className="desktop-nav" aria-label="Main navigation"><Link href="/explore" className={isActive("/explore") ? "active" : undefined}>Explore</Link></nav>
        <Form action="/explore" className="header-search"><Search size={16} aria-hidden="true" /><label className="visually-hidden" htmlFor="nav-search">Search projects</label><input id="nav-search" name="q" placeholder="Search projects" /></Form>
        <div className="header-actions desktop-header-actions">
          
          {isLoggedIn ? <><Link className={`header-login ${isActive("/dashboard") ? "active" : ""}`.trim()} href="/dashboard">Dashboard</Link><form action={signOut}><button className="header-login header-logout" type="submit">Log out</button></form><Link className={`button button-primary header-join ${isActive("/projects/new") ? "active" : ""}`.trim()} href="/projects/new">Create project</Link></> : <><Link className={`header-login ${isActive("/auth/login") ? "active" : ""}`.trim()} href="/auth/login">Log in</Link><Link className={`button button-primary header-join ${isActive("/auth/register") ? "active" : ""}`.trim()} href="/auth/register">Join the community</Link></>}
        </div>
        <div className="mobile-header-controls">
          
          <Link className="mobile-login-button" href={isLoggedIn ? "/dashboard" : "/auth/login"}>{isLoggedIn ? "Dashboard" : "Log in"}</Link>
          <MobileNavigation isLoggedIn={isLoggedIn} />
        </div>
      </div>
    </header>
  );
}
