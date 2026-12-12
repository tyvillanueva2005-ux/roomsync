import Script from "next/script";
import "./globals.css";

export const metadata = {
  title: "RoomSync",
  description: "Share expenses and chores fairly with your roommates.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        <footer className="site-footer">Made for MIS325</footer>
        {/* Apply the saved theme before the page becomes interactive, to avoid a flash. */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}`}
        </Script>
      </body>
    </html>
  );
}
