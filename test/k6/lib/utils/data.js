// =============================================================================
// MASSA DE DADOS EXTERNA + SHARED ARRAY (Data Driven Test)
// O SharedArray lê o arquivo UMA ÚNICA VEZ (no init) e compartilha a mesma
// cópia em memória entre todos os VUs (economiza memória em testes grandes).
// =============================================================================
import { SharedArray } from 'k6/data';

// Arquivo JSON: termos de busca + filtros (categoria, faixa de preço)
export const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../../data/buscas.json'));
});

// Arquivo CSV: produtos e quantidades que serão colocados no carrinho
export const produtos = new SharedArray('produtos', function () {
  const linhas = open('../../data/produtos.csv').trim().split(/\r?\n/);
  linhas.shift(); // remove o cabeçalho "produtoId,quantidade"
  return linhas.map((linha) => {
    const [produtoId, quantidade] = linha.split(',');
    return { produtoId: Number(produtoId), quantidade: Number(quantidade) };
  });
});

export function itemAleatorio(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}
