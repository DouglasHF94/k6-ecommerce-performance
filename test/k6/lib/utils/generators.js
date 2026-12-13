// =============================================================================
// GERAÇÃO DINÂMICA DE DADOS ÚNICOS
// A API retorna 409 se o e-mail já estiver cadastrado. Para que o teste não
// gere erros "falsos", cada cadastro usa um e-mail que nunca se repete:
//   timestamp + id do VU no teste + número da iteração + sufixo aleatório.
// =============================================================================
import exec from 'k6/execution';

const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fabio', 'Gabi', 'Hugo', 'Iris', 'Joao'];
const SOBRENOMES = ['Silva', 'Souza', 'Costa', 'Lima', 'Pereira', 'Almeida', 'Rocha', 'Gomes'];

function sufixoAleatorio(tamanho = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < tamanho; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Identificador único: nunca se repete entre VUs nem entre iterações
export function idUnico() {
  const vu = exec.vu.idInTest;
  const iter = exec.vu.iterationInScenario;
  return `${Date.now()}${vu}${iter}${sufixoAleatorio()}`;
}

export function gerarUsuario() {
  const id = idUnico();
  const nome = NOMES[Math.floor(Math.random() * NOMES.length)];
  const sobrenome = SOBRENOMES[Math.floor(Math.random() * SOBRENOMES.length)];
  return {
    name: `${nome} ${sobrenome} ${id.slice(-5)}`,
    email: `qa.k6.${id}@teste.com`,
    password: `Senha@${sufixoAleatorio(8)}`,
  };
}

export function gerarProduto(categoryIds) {
  const id = idUnico();
  return {
    name: `Produto K6 ${id}`,
    description: `Produto criado dinamicamente pelo teste de carga (${id})`,
    categoryId: categoryIds[Math.floor(Math.random() * categoryIds.length)],
    price: Number((Math.random() * 5000 + 10).toFixed(2)),
    stock: Math.floor(Math.random() * 500) + 1,
  };
}
