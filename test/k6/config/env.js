// =============================================================================
// VARIÁVEIS DE AMBIENTE
// Todas as configurações que podem mudar entre execuções são lidas de __ENV.
// Exemplo: k6 run -e BASE_URL=http://localhost:3000 -e VUS=20 test/k6/main.js
// Se a variável não for informada, é usado o valor padrão (depois do ||).
// =============================================================================

export const ENV = {
  // URL da API de eCommerce
  BASE_URL: __ENV.BASE_URL || 'http://localhost:3000',

  // Credenciais do administrador (usadas na função setup)
  ADMIN_EMAIL: __ENV.ADMIN_EMAIL || 'admin@ecommerce.local',
  ADMIN_PASSWORD: __ENV.ADMIN_PASSWORD || '123456',

  // Qual cenário executar: "todos", "fechado" ou "aberto"
  CENARIO: (__ENV.CENARIO || 'todos').toLowerCase(),

  // Modelo FECHADO: quantidade máxima de usuários virtuais no platô
  VUS: Number(__ENV.VUS || 10),

  // Modelo ABERTO: throughput alvo (iterações iniciadas por segundo)
  RATE: Number(__ENV.RATE || 15),

  // Duração do platô (tempo de carga estável)
  DURACAO: __ENV.DURACAO || '2m',

  // Think time (segundos) - pausa aleatória entre MIN e MAX
  THINK_TIME_MIN: Number(__ENV.THINK_TIME_MIN || 1),
  THINK_TIME_MAX: Number(__ENV.THINK_TIME_MAX || 3),
};
