import "./globals.css";
export const metadata = {
  title: "Daymark · Personal dashboard",
  description: "Your time, finances, goals, and daily routine.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
