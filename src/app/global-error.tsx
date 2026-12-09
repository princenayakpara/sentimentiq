"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#0b1020",
          color: "#f1f5f9",
          fontFamily: "system-ui, sans-serif",
          margin: 0,
          minHeight: "100vh",
        }}
      >
        <main
          role="alert"
          style={{
            alignItems: "center",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            margin: "0 auto",
            minHeight: "100vh",
            maxWidth: "42rem",
            padding: "0 1.5rem",
            textAlign: "center",
          }}
        >
          <h1>SentimentIQ could not start this page</h1>
          <p>Something went wrong. Please try again.</p>
          <button
            type="button"
            onClick={reset}
            style={{ cursor: "pointer", padding: "0.65rem 1rem" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
