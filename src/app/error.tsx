"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="page-width" style={{ padding: "2rem 0" }}>
      <h2>Something went wrong.</h2>
      <p>This page could not be loaded. Please try again.</p>
      <button className="button button-secondary" onClick={reset}>Try again</button>
    </div>
  );
}