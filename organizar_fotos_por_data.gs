/**
 * Organiza as fotos e vídeos do Google Drive em pastas por data.
 *
 * Resultado (dentro da pasta CELULAR):
 *   CELULAR/2014/03 - Março/IMG-20140312-WA0001.jpg
 *   CELULAR/2019/04 - Abril/IMG-20190427-WA0014.jpg
 *   CELULAR/Sem data/...        (só se não der para descobrir a data)
 *
 * O que ele faz:
 *   - Pega os arquivos soltos dentro de CELULAR e os 3 soltos em FOTOS.
 *   - Descobre a data pelo nome do arquivo (IMG-20180916-WA0016, IMG_20190427_..., VID-..., Screenshot_..., 2022-05-11 ...).
 *     Se o nome não tiver data, usa a data do arquivo no Drive.
 *   - MOVE (não copia e não apaga nada). As outras pastas (FAMÍLIA, AMIGOS, CASAMENTO...) não são tocadas.
 *
 * Como usar:
 *   1. No computador, abra https://script.google.com e clique em "Novo projeto".
 *   2. Apague o que estiver lá, cole TODO este código e salve (ícone de disquete).
 *   3. Escolha a função "simular" no topo e clique em "Executar". Autorize o acesso ao Drive.
 *      Ela NÃO move nada; só mostra no "Registro de execução" para onde cada foto iria.
 *   4. Se estiver tudo certo, escolha a função "organizar" e clique em "Executar".
 *   5. O Google limita cada execução a ~6 minutos. Se aparecer "Ainda faltam arquivos",
 *      é só clicar em "Executar" de novo até aparecer "CONCLUÍDO".
 */

const PASTA_FOTOS_ID = '1j5g_KreYnNn_Ol_hKWbVd8KE_m43nErK';   // pasta FOTOS
const PASTA_CELULAR_ID = '1-Sm306IgxqZ2Kzpzk8cB9LxXLuP7NDUt'; // pasta FOTOS/CELULAR (destino)

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const LIMITE_MS = 5 * 60 * 1000; // para antes dos 6 minutos do Google

function simular() { executar_(true); }
function organizar() { executar_(false); }

function executar_(soSimular) {
  const inicio = Date.now();
  const celular = DriveApp.getFolderById(PASTA_CELULAR_ID);
  const origens = [celular, DriveApp.getFolderById(PASTA_FOTOS_ID)];
  const cache = {};
  let movidos = 0;

  for (const origem of origens) {
    const arquivos = origem.getFiles();
    while (arquivos.hasNext()) {
      if (Date.now() - inicio > LIMITE_MS) {
        Logger.log(`Ainda faltam arquivos. ${movidos} organizados nesta rodada. Clique em "Executar" de novo.`);
        return;
      }
      const arquivo = arquivos.next();
      const data = descobrirData_(arquivo);
      const caminho = data
        ? [String(data.ano), pad_(data.mes) + ' - ' + MESES[data.mes - 1]]
        : ['Sem data'];

      if (soSimular) {
        Logger.log(`${arquivo.getName()}  →  CELULAR/${caminho.join('/')}`);
      } else {
        arquivo.moveTo(pastaDestino_(celular, caminho, cache));
      }
      movidos++;
    }
  }
  Logger.log(soSimular
    ? `SIMULAÇÃO: ${movidos} arquivos seriam organizados. Nada foi movido.`
    : `CONCLUÍDO: ${movidos} arquivos organizados nesta rodada.`);
}

/** Tenta ler a data do nome do arquivo; senão usa a data do arquivo no Drive. */
function descobrirData_(arquivo) {
  const nome = arquivo.getName();
  // 20180916, 2018-09-16, 2018_09_16
  const m = nome.match(/(19[89]\d|20[0-4]\d)[-_]?(0[1-9]|1[0-2])[-_]?(0[1-9]|[12]\d|3[01])/);
  if (m) return { ano: Number(m[1]), mes: Number(m[2]) };

  const d = arquivo.getLastUpdated() || arquivo.getDateCreated();
  if (!d) return null;
  const tz = Session.getScriptTimeZone();
  return {
    ano: Number(Utilities.formatDate(d, tz, 'yyyy')),
    mes: Number(Utilities.formatDate(d, tz, 'MM')),
  };
}

/** Encontra (ou cria) a subpasta do caminho, ex.: ['2018', '09 - Setembro']. */
function pastaDestino_(raiz, caminho, cache) {
  let pasta = raiz;
  let chave = '';
  for (const nome of caminho) {
    chave += '/' + nome;
    if (!cache[chave]) {
      const existentes = pasta.getFoldersByName(nome);
      cache[chave] = existentes.hasNext() ? existentes.next() : pasta.createFolder(nome);
    }
    pasta = cache[chave];
  }
  return pasta;
}

function pad_(n) { return (n < 10 ? '0' : '') + n; }
