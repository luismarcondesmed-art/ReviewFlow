// Registers the reminder secrets in Vercel (Production, Sensitive). Run by the owner of the project:
//   node scripts/configurar-lembretes.mjs <service-account.json | folder with it>
// Values go to the Vercel CLI through stdin and are never printed. Needs a signed-in CLI (npx vercel login).
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { generateVAPIDKeys } from 'web-push';

const FIREBASE_PROJECT = 'med-heklp';
const TARGET = '--project review-flow --scope luismarcondesmed-arts-projects';

function fail(message) {
  console.error(`\nErro: ${message}`);
  process.exit(1);
}

// One command string: npx is a .cmd on Windows and needs the shell. Only constants go in it.
function vercel(command, input) {
  return spawnSync(`npx --yes vercel@latest ${command} ${TARGET}`, { shell: true, encoding: 'utf8', input: input ?? '' });
}

function findAccountFile(path) {
  if (!path) fail('informe o arquivo JSON da conta de serviço ou a pasta onde ele está.');
  if (!statSync(path).isDirectory()) return path;
  // The Firebase console names it <project>-firebase-adminsdk-*.json; Google Cloud, <project>-<key id>.json.
  const files = readdirSync(path)
    .filter((name) => name.startsWith(`${FIREBASE_PROJECT}-`) && name.endsWith('.json'))
    .map((name) => join(path, name))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return files[0] ?? fail('nenhum JSON da conta de serviço nessa pasta.');
}

function readAccount(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fail('não consegui ler o JSON da conta de serviço.');
  }
}

function add(name, value, extra = '') {
  const result = vercel(`env add ${name} --environment production --sensitive --yes ${extra}`, value);
  // The CLI output is not shown, in case it ever repeats the value.
  if (result.status !== 0) fail(`a Vercel recusou ${name} (código ${result.status}).`);
  console.log(`${name}: cadastrada`);
}

const file = findAccountFile(process.argv[2]);
const account = readAccount(file);
if (account.type !== 'service_account' || account.project_id !== FIREBASE_PROJECT || !account.client_email || !account.private_key) {
  fail(`o arquivo não é uma conta de serviço do projeto ${FIREBASE_PROJECT}.`);
}
console.log(`Usando a chave ${String(account.private_key_id).slice(0, 8)}… de ${file}`);

const list = vercel('env ls --environment production');
if (list.status !== 0) fail('não consegui listar as variáveis. Rode "npx vercel login" e tente de novo.');
const listed = `${list.stdout}${list.stderr}`;
const existing = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'].filter((name) => new RegExp(`\\b${name}\\b`).test(listed));
if (existing.length === 1) fail(`só ${existing[0]} existe. Apague-a na Vercel e rode de novo, para gerar o par completo.`);

if (existing.length === 2) {
  console.log('Chaves VAPID: já existem, mantidas');
} else {
  const { publicKey, privateKey } = generateVAPIDKeys();
  add('VAPID_PUBLIC_KEY', publicKey);
  add('VAPID_PRIVATE_KEY', privateKey);
}
add('FIREBASE_SERVICE_ACCOUNT', JSON.stringify(account), '--force');
console.log('\nPronto. Falta um novo deploy de produção; depois apague o arquivo JSON.');
