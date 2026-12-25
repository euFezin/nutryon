import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function renderApp(bundle: LocalPersistenceBundle, initialEntries: string[]) {
  return render(
    <PersistenceProvider repositories={bundle.repositories}>
      <AuthProvider pbkdf2Iterations={1_000}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </PersistenceProvider>,
  );
}

describe('Jornada completa ponta a ponta e isolamento multiusuário (Nutryon v1)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_e2e_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('mantém isolamento completo entre Usuário A e Usuário B ao longo de todos os módulos', async () => {
    renderApp(bundle, ['/cadastro']);

    // 1. Cadastro do Usuário A
    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Alice Ferreira' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'alice@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pular por enquanto/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    // 2. Perfil -> Editar Perfil (altura) -> Configurações -> Meta Nutricional + ativação de plano para Usuário A
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Editar Perfil/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Altura/i }));
    const heightDialog = await screen.findByRole('dialog');
    fireEvent.change(within(heightDialog).getByLabelText(/Altura \(cm\)/i), {
      target: { value: '170' },
    });
    fireEvent.click(within(heightDialog).getByRole('button', { name: /^Salvar$/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Altura atualizada/i);

    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Configurações/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Meta Nutricional/i }));
    expect(
      await screen.findByRole('heading', { name: /^Metas$/i }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Ver detalhes do cálculo/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Ganhar massa/i }));
    fireEvent.click(screen.getByRole('button', { name: /Atualizar metas/i }));

    expect(
      await screen.findByText(/Metas atualizadas!.*Ganho muscular controlado/i),
    ).toBeInTheDocument();

    // 3. Refeições com alimento oficial TACO
    fireEvent.click(screen.getByRole('link', { name: /^Refeições$/i }));
    const addFoodButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addFoodButtons[0]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    fireEvent.click(
      (await within(dialog).findAllByRole('option', { name: /Arroz integral cozido/i }))[0],
    );
    fireEvent.change(within(dialog).getByLabelText(/Quantidade consumida/i), {
      target: { value: '100' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));
    expect(await screen.findByText('Arroz integral cozido (100 g)')).toBeInTheDocument();

    // 4. Hábitos diários (água e passos)
    fireEvent.click(screen.getByRole('link', { name: /^Hábitos$/i }));
    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ Garrafa \(500 ml\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ 1\.000 passos/i }));
    expect(await screen.findByText('500 ml')).toBeInTheDocument();
    expect(await screen.findByText(/1\.000 passos/i)).toBeInTheDocument();

    // 5. Logout do Usuário A e cadastro do Usuário B
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Sair\b/i }));
    expect(await screen.findByText(/Os quatro pilares do Nutryon/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Criar conta gratuita/i }));
    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Bruno Costa' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'bruno@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pular por enquanto/i }));

    // Usuário B não enxerga plano, calorias nem hábitos do Usuário A
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(await screen.findByText(/Sem meta calórica ativa/i)).toBeInTheDocument();
    expect(screen.getByText('0 ml')).toBeInTheDocument();
    expect(screen.queryByText(/Arroz integral cozido/i)).not.toBeInTheDocument();

    // 6. Logout do Usuário B e retorno com Usuário A -> todos os dados intactos
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Sair\b/i }));
    expect(await screen.findByText(/Os quatro pilares do Nutryon/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Já tenho conta/i }));
    fireEvent.change(await screen.findByLabelText(/^E-mail$/i), {
      target: { value: 'alice@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Entrar$/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(await screen.findByText(/Arroz integral cozido/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sem meta calórica ativa/i)).not.toBeInTheDocument();
    expect(screen.getByText('500 ml')).toBeInTheDocument();
    expect(screen.getByText('1.000')).toBeInTheDocument();
  });
});
