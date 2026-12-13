// =============================================================================
// CENÁRIO 1 - JORNADA DE COMPRA (executado no MODELO FECHADO / ramping-vus)
// Usuário novo se cadastra -> faz login -> navega -> adiciona ao carrinho
// -> fecha o pedido -> consulta pedidos.
// =============================================================================
import { group } from 'k6';
import { cadastrarUsuario, login, consultarUsuarioLogado } from '../lib/requests/auth.js';
import { listarProdutos, detalharProduto, consultarEstoque, cadastrarProduto } from '../lib/requests/products.js';
import { adicionarItemCarrinho, consultarCarrinho, criarPedido, consultarPedido, listarPedidos } from '../lib/requests/orders.js';
import { gerarUsuario, gerarProduto } from '../lib/utils/generators.js';
import { buscas, produtos, itemAleatorio } from '../lib/utils/data.js';
import { jornadaCompraDuracao } from '../lib/utils/metrics.js';
import { thinkTime } from '../lib/utils/think-time.js';

export function jornadaDeCompra(data) {
  let duracaoTotal = 0;
  const somar = (res) => { duracaoTotal += res.timings.duration; return res; };
  let token = null;

  group('01 - Cadastro e login', () => {
    // GERAÇÃO DINÂMICA: e-mail único a cada iteração (evita 409 de duplicidade)
    const usuario = gerarUsuario();
    somar(cadastrarUsuario(usuario));
    thinkTime();

    // REAPROVEITAMENTO: o e-mail/senha gerados acima são usados no login,
    // e o token retornado pelo login é usado em todas as próximas requests
    const resultado = login(usuario.email, usuario.password);
    somar(resultado.res);
    token = resultado.token;
    if (token) somar(consultarUsuarioLogado(token));
  });

  if (!token) return; // sem token não faz sentido seguir o fluxo
  thinkTime();

  group('02 - Backoffice: cadastro de produto', () => {
    // Token do ADMIN e ids das categorias vieram da função setup()
    somar(cadastrarProduto(data.adminToken, gerarProduto(data.categoryIds)));
  });
  thinkTime();

  // DATA DRIVEN: filtros e produtos vêm dos arquivos externos (SharedArray)
  const busca = itemAleatorio(buscas);
  const item = itemAleatorio(produtos);

  group('03 - Navegação no catálogo', () => {
    somar(listarProdutos(busca));
    thinkTime();
    somar(detalharProduto(item.produtoId));
    somar(consultarEstoque(item.produtoId));
  });
  thinkTime();

  group('04 - Carrinho e checkout', () => {
    somar(adicionarItemCarrinho(token, item.produtoId, item.quantidade));
    somar(consultarCarrinho(token));
    thinkTime();

    const resPedido = somar(criarPedido(token));
    if (resPedido.status === 201) {
      // REAPROVEITAMENTO: id do pedido criado é usado na próxima request
      somar(consultarPedido(token, resPedido.json('id')));
    }
    somar(listarPedidos(token));
  });

  // MÉTRICA CUSTOMIZADA: tempo total gasto nas requests da jornada
  jornadaCompraDuracao.add(duracaoTotal);
  thinkTime();
}
