import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const letra = Figtree({ subsets: ["latin"], variable: "--f-texto" });

export const metadata: Metadata = {
  title: { default: "Best Bank: compara productos financieros en Colombia", template: "%s | Best Bank" },
  description: "Compara CDT, tarjetas de crédito y préstamos de libre inversión de las entidades vigiladas en Colombia.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={letra.variable}>
      <body>
        <header className="barra">
          <Link href="/" className="marca">Best Bank</Link>
          <Link href="/metodologia/">Cómo calculamos</Link>
        </header>
        {children}
        <footer className="pie">
          <p>Datos de la Superintendencia Financiera y de los tarifarios de cada banco.</p>
          <p>Comparador informativo. No somos un banco ni damos asesoría financiera.</p>
        </footer>
      </body>
    </html>
  );
}
