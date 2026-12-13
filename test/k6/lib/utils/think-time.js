// =============================================================================
// THINK TIME
// Simula o tempo que um usuário real "pensa" entre uma ação e outra
// (ler a página, escolher um produto...). Usa sleep() com valor aleatório
// entre THINK_TIME_MIN e THINK_TIME_MAX (variáveis de ambiente).
// =============================================================================
import { sleep } from 'k6';
import { ENV } from '../../config/env.js';

export function thinkTime(min = ENV.THINK_TIME_MIN, max = ENV.THINK_TIME_MAX) {
  sleep(min + Math.random() * (max - min));
}
