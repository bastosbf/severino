// Copy-gate self-tests: node --test tool/copy_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { analyzeCopyItems, extractDartCopy, extractHtmlCopy } from './copy_gate.mjs';

const kinds = (items, allowlist) =>
  analyzeCopyItems(items, allowlist).map((v) => v.kind);
const item = (text, slot = 'subtitle', extra = {}) =>
  ({ text, slot, file: 'lib/settings_page.dart', line: 10, ...extra });

test('objective copy passes: short subtitle, state, outcome label', () => {
  assert.deepEqual(kinds([
    item('Send a reset link to your email'),
    item('Ativo desde 12/12/2026'),
    item('Delete note', 'label'),
    item('No notes yet', 'title'),
    item('New note', 'label'),
  ]), []);
});

test('long explanatory subtitle fails budget even without banned words', () => {
  const v = analyzeCopyItems([item(
    'Este recurso permite que a equipe acompanhe todas as solicitações ' +
    'enviadas pelos usuários durante o período selecionado na tela anterior')]);
  assert.ok(v.some((x) => x.kind === 'meta_copy_budget'));
});

test('toggle subtitle is stricter than a plain subtitle', () => {
  const longer = 'Receber avisos de novas solicitações da equipe inteira no aplicativo móvel toda semana';
  assert.ok(longer.length <= 90 && longer.length > 80, `${longer.length}`);
  assert.deepEqual(kinds([item(longer)]), []);
  assert.ok(kinds([item(longer, 'subtitle', { context: 'toggle' })])
    .includes('meta_copy_budget'));
});

test('generic meta patterns fail in Portuguese and English', () => {
  for (const text of [
    'Funciona sem internet e sincroniza depois',
    'Cada um configura o seu próprio token',
    'Vem desativado por padrão para novos usuários',
    'Works without an account, each user has their own workspace',
    'Enabled by default; who pays controls the budget',
    'Opcional, pode preencher depois quando quiser',
    'O código vai para o e-mail real; o endereço do sistema não recebe e-mail',
    'Isso fica assim porque o papel define o acesso',
    'Obs.: lembre-se de que não precisa configurar nada',
  ]) {
    assert.ok(kinds([item(text)]).includes('meta_copy_pattern'), text);
  }
});

test('error and destructive-confirm copy may explain consequence', () => {
  assert.deepEqual(kinds([
    item('Não foi possível salvar porque a conexão caiu. Verifique a internet e tente de novo.', 'errorText'),
    item('Excluir apaga o registro para todos porque ele é compartilhado. Essa ação não pode ser desfeita.', 'content', { context: 'dialog' }),
  ]), []);
});

test('repeated and near-duplicate long copy fails', () => {
  const text = 'Configure o canal para receber avisos de novas solicitações';
  const v = analyzeCopyItems([
    item(text), item(text, 'helperText', { file: 'lib/other_page.dart', line: 3 }),
  ]);
  assert.ok(v.some((x) => x.kind === 'meta_copy_repeated'));
  const near = analyzeCopyItems([
    item('Configure o canal para receber avisos de novas solicitações da equipe'),
    item('Configure o canal para receber avisos de novas solicitações da equipe agora',
      'helperText', { file: 'lib/other_page.dart', line: 3 }),
  ]);
  assert.ok(near.some((x) => x.kind === 'meta_copy_repeated'));
  // Short repeated labels are fine.
  assert.deepEqual(kinds([item('Cancel', 'label'), item('Cancel', 'label')]), []);
});

test('pervasive density: many long helpers on one screen fail together', () => {
  const helpers = Array.from({ length: 5 }, (_, i) => item(
    `Ajuste número ${i} aplicado às solicitações recebidas pela equipe de plantão`,
    'helperText', { line: 10 + i }));
  assert.ok(kinds(helpers).includes('meta_copy_pervasive'));
});

test('allowlist: justified guide entry passes, unjustified/stale fail', () => {
  const guideText = 'Como funciona: cada um configura o seu canal porque o custo é de quem opera a conta.';
  const items = [item(guideText, 'text', { file: 'lib/guide_page.dart' })];
  assert.ok(kinds(items).includes('meta_copy_pattern'));
  assert.deepEqual(kinds(items, [{
    kind: 'guide', file: 'lib/guide_page.dart',
    reason: 'Step-by-step setup guide the user opens on purpose',
  }]), []);
  assert.deepEqual(kinds(items, [{
    kind: 'guide', text: guideText,
    reason: 'Step-by-step setup guide the user opens on purpose',
  }]), []);
  assert.ok(kinds(items, [{ kind: 'guide', file: 'lib/guide_page.dart' }])
    .includes('copy_allowlist_invalid'));
  assert.ok(kinds(items, [{
    kind: 'whatever', text: guideText,
    reason: 'Step-by-step setup guide the user opens on purpose',
  }]).includes('copy_allowlist_invalid'));
  assert.ok(kinds([item('Curto')], [{
    kind: 'guide', text: 'Texto que não existe mais na tela alguma',
    reason: 'Step-by-step setup guide the user opens on purpose',
  }]).includes('copy_allowlist_stale'));
  // File-wide waiver is not available for non-guide kinds.
  assert.ok(kinds(items, [{
    kind: 'error', file: 'lib/guide_page.dart',
    reason: 'Trying to waive a whole file without naming the text',
  }]).includes('copy_allowlist_invalid'));
});

test('extraction: slots, toggle context, concatenation, interpolation, consts', () => {
  const dart = `
    class SettingsPage extends StatelessWidget {
      Widget build(BuildContext context) => Column(children: [
        SwitchListTile(
          title: const Text('Avisos'),
          subtitle: const Text('Funciona sem internet, '
              'cada um configura o seu canal'),
          value: true, onChanged: (_) {},
        ),
        ListTile(title: Text('Conta'), subtitle: Text('Código para $email.')),
        TextField(decoration: InputDecoration(
          labelText: 'E-mail', helperText: 'Opcional, pode preencher depois')),
      ]);
    }
    const _hint = 'Este texto explica o bastidor inteiro do recurso para o usuário';
    final _errorMessage = 'Falhou porque a conexão caiu. Tente de novo.';
    final route = '/settings/notifications';
    final event = 'settings_opened';
  `;
  const items = extractDartCopy(dart, 'lib/settings_page.dart');
  const toggle = items.find((i) => i.context === 'toggle' && i.slot === 'subtitle');
  assert.ok(toggle, JSON.stringify(items));
  assert.match(toggle.text, /Funciona sem internet, cada um/);
  assert.ok(items.some((i) => i.slot === 'helperText'));
  assert.ok(items.some((i) => i.slot === 'candidate' && /bastidor/.test(i.text)));
  assert.ok(items.some((i) => i.slot === 'errorText'));
  assert.ok(!items.some((i) => i.text.includes('/settings')));
  assert.ok(!items.some((i) => i.text.includes('settings_opened')));
  const v = analyzeCopyItems(items);
  assert.ok(v.some((x) => x.kind === 'meta_copy_pattern'));
  assert.ok(!v.some((x) => /Falhou/.test(x.text)), 'error copy exempt');
});

test('extraction: comments and code strings are not visible copy', () => {
  const dart = `
    // Funciona sem internet porque cada um configura o seu, por padrão.
    final q = collection('notes').where('status', isEqualTo: 'open');
    debugPrint('Sync works without network because each user has their own queue');
    Widget build() => const Text('Notes');
  `;
  const items = extractDartCopy(dart, 'lib/notes_page.dart');
  assert.deepEqual(items.map((i) => i.text), ['Notes']);
});

test('html copy is checked with the same patterns', () => {
  const items = extractHtmlCopy(
    '<div id="boot">Carregando…</div>' +
    '<p>Funciona sem conta porque cada um configura o seu acesso</p>' +
    '<input placeholder="E-mail ou telefone">', 'web/index.html');
  assert.ok(items.some((i) => i.slot === 'hintText'));
  assert.ok(analyzeCopyItems(items)
    .some((v) => v.kind === 'meta_copy_pattern'));
});

test('interpolated data composites are not multi-sentence prose', () => {
  const items = extractDartCopy(`
    Widget build() => ListTile(
      title: Text('$count $label'),
      subtitle: Text('Block $block - Unit $unit · $status'),
    );
  `, 'lib/list_page.dart');
  assert.deepEqual(analyzeCopyItems(items), []);
});

test('same error copy on several screens is consistency, not repetition', () => {
  const err = 'Não foi possível carregar. Confira a conexão e recarregue.';
  assert.deepEqual(kinds([
    item(err, 'errorText'),
    item(err, 'errorText', { file: 'lib/other_page.dart', line: 3 }),
  ]), []);
  // The same text as explanatory copy still fails repetition.
  assert.ok(kinds([
    item('Configure o canal para receber avisos de novas solicitações'),
    item('Configure o canal para receber avisos de novas solicitações',
      'helperText', { file: 'lib/other_page.dart', line: 3 }),
  ]).includes('meta_copy_repeated'));
});
