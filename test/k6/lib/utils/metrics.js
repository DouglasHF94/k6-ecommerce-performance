// =============================================================================
// MÉTRICAS CUSTOMIZADAS
// Além das métricas nativas do k6 (http_req_duration, http_req_failed...),
// criamos métricas de negócio. Elas aparecem no resumo do terminal e no
// web dashboard, e também têm thresholds em config/options.js.
// =============================================================================
import { Counter, Rate, Trend } from 'k6/metrics';

// Counter -> soma: quantos usuários foram cadastrados durante o teste
export const usuariosCadastrados = new Counter('usuarios_cadastrados');

// Counter -> soma: quantos produtos foram cadastrados durante o teste
export const produtosCadastrados = new Counter('produtos_cadastrados');

// Rate -> percentual: % de pedidos (POST /orders) criados com sucesso
export const pedidosCriadosComSucesso = new Rate('pedidos_criados_com_sucesso');

// Trend -> estatísticas (avg, p95...): tempo total da jornada de compra
// (somatório das durações das requests do fluxo, sem contar o think time)
export const jornadaCompraDuracao = new Trend('jornada_compra_duracao', true);

// Counter -> soma: quantos erros 5xx (erro da APLICAÇÃO) ocorreram
export const errosAplicacao5xx = new Counter('erros_aplicacao_5xx');

// Registra 5xx com a tag do endpoint, para saber ONDE ocorreu o erro
export function registrarErro5xx(res, nomeEndpoint) {
  if (res.status >= 500) {
    errosAplicacao5xx.add(1, { endpoint: nomeEndpoint });
  }
}
