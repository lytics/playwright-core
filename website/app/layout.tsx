import { Head } from 'nextra/components';
import { getPageMap } from 'nextra/page-map';
import { Footer, Layout, Navbar } from 'nextra-theme-docs';
import 'nextra-theme-docs/style.css';
import './globals.css';

export const metadata = {
  title: {
    default: 'playwright-core',
    template: '%s | playwright-core',
  },
  description:
    'Annotation-driven Playwright testing infrastructure for better observability and traceability',
};

const logo = (
  <span style={{ fontWeight: 'bold' }}>
    <span style={{ color: '#7c3aed' }}>playwright</span>-core
  </span>
);

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pageMap = await getPageMap();

  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head faviconGlyph="🎭" />
      <body>
        <Layout
          pageMap={pageMap}
          docsRepositoryBase="https://github.com/lytics/playwright-core/tree/main/website/content"
          editLink="Edit this page on GitHub"
          sidebar={{ defaultMenuCollapseLevel: 1 }}
          navbar={<Navbar logo={logo} projectLink="https://github.com/lytics/playwright-core" />}
          footer={<Footer>MIT {new Date().getFullYear()} © Contentstack</Footer>}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
