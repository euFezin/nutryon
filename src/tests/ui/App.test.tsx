import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { Footer } from '@/components/Footer/Footer';
import { Navbar } from '@/components/Navbar/Navbar';
import { Input, ProgressBar } from '@/components/ui';
import { AboutPage } from '@/pages/AboutPage/AboutPage';
import { LandingPage } from '@/pages/LandingPage/LandingPage';
import { createLocalPersistence } from '@/persistence/local/createLocalPersistence';

describe('Identidade visual e componentes base do Nutryon', () => {
  it('renderiza a página inicial com identidade exclusiva Nutryon', async () => {
    const bundle = createLocalPersistence(`nutryon_ui_app_${crypto.randomUUID()}`);

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/']}>
            <Navbar />
            <Routes>
              <Route path="/" element={<LandingPage />} />
            </Routes>
            <Footer />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(screen.getAllByText('Nutryon').length).toBeGreaterThanOrEqual(2);
    expect(await screen.findByText(/Os quatro pilares do Nutryon/i)).toBeInTheDocument();
    expect(screen.queryByText(/Vitracka/i)).not.toBeInTheDocument();

    await bundle.dbClient.close();
  });

  it('exibe a declaração histórica obrigatória na página institucional Sobre', async () => {
    const bundle = createLocalPersistence(`nutryon_ui_about_${crypto.randomUUID()}`);

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/sobre']}>
            <AboutPage />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      screen.getByText(
        /Nutryon is the successor to the original Vitracka project, rebuilt with a renewed architecture and a more focused purpose\./i,
      ),
    ).toBeInTheDocument();

    await bundle.dbClient.close();
  });

  it('expõe atributos de acessibilidade corretos em Input e ProgressBar', () => {
    render(
      <>
        <Input label="Peso" unit="kg" error="Informe um peso válido." />
        <ProgressBar value={1500} max={2500} label="Calorias consumidas" />
      </>,
    );

    const input = screen.getByLabelText('Peso');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um peso válido.');

    const bar = screen.getByRole('progressbar', { name: 'Calorias consumidas' });
    expect(bar).toHaveAttribute('aria-valuenow', '1500');
    expect(bar).toHaveAttribute('aria-valuemax', '2500');
  });
});
