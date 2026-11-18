// Las páginas son HTML estático en public/ (generadas desde paginas/). Este layout solo cubre rutas internas de Next.
export const metadata = { title: "Mystic Club" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#161615", color: "#f5e6d0", fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
