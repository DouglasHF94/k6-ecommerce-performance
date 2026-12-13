// =============================================================================
// CENÁRIO 2 - NAVEGAÇÃO NO CATÁLOGO (executado no MODELO ABERTO / arrival-rate)
// Visitantes anônimos chegando no site a uma taxa constante (throughput):
// buscam um termo, filtram a lista de produtos, consultam estoque e categorias.
// =============================================================================
import { group } from 'k6';
import { buscarProdutos, listarProdutos, consultarEstoque, listarCategorias } from '../lib/requests/products.js';
import { buscas, produtos, itemAleatorio } from '../lib/utils/data.js';
import { thinkTime } from '../lib/utils/think-time.js';

export function navegacaoCatalogo() {
  // DATA DRIVEN: cada iteração pega uma linha aleatória da massa externa
  const busca = itemAleatorio(buscas);
  const item = itemAleatorio(produtos);

  group('Visitante - busca e catálogo', () => {
    buscarProdutos({ termo: busca.termo });
    thinkTime(0.5, 1.5);
    listarProdutos({ ...busca, page: Math.ceil(Math.random() * 3) });
    thinkTime(0.5, 1.5);
    consultarEstoque(item.produtoId);
    listarCategorias();
  });
}
