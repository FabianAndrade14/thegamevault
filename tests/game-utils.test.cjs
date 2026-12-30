const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeGameText, hasSameGame, isHttpUrl, parseDateInput, toDateInput, formatCop } =
  require(process.argv[2] || './.compiled/game-utils.js');

test('Normaliza mayúsculas, tildes y puntuación', () => {
  assert.equal(normalizeGameText('  Écos: DEL--Bosque  '), 'ecos del bosque');
});
test('Una misma plataforma se considera duplicada; otra plataforma no', () => {
  const game = {name:'Aventura de Cristal', platformName:'Nintendo Switch'};
  assert.equal(hasSameGame(game, {name:'AVENTURA de Cristál',platformName:'nintendo switch'}),true);
  assert.equal(hasSameGame(game, {name:'Aventura de Cristal',platformName:'Nintendo Switch 2'}),false);
});
test('Valida enlaces y rechaza esquemas inseguros y credenciales', () => {
  assert.equal(isHttpUrl('https://example.org/cover.png'),true);
  for (const value of ['javascript:alert(1)','data:image/svg+xml,abc','https://user:pass@example.org','not-a-url','']) assert.equal(isHttpUrl(value),false);
});
test('Fecha de calendario no se desplaza y rechaza valores inválidos', () => {
  assert.equal(toDateInput(parseDateInput('2024-02-29')),'2024-02-29');
  assert.equal(parseDateInput('2025-02-29'),null);
  assert.equal(parseDateInput('2026-13-01'),null);
  assert.equal(parseDateInput('not-a-date'),null);
});
test('COP presenta cero como monto válido y distingue valores faltantes', () => {
  assert.equal(formatCop(null),'Sin registrar');
  assert.notEqual(formatCop(0),'Sin registrar');
  assert.ok(formatCop(120000).includes('120.000'));
});
