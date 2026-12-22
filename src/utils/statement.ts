/**
 * Leitura de extratos OFX e CSV no próprio aparelho: o arquivo não sai do navegador, só as linhas lidas vão ao servidor.
 */
import type { StatementLine } from '../types/statement';

export const MAX_LINES = 1000;
export const MAX_BYTES = 3 * 1024 * 1024;

/** Problema no arquivo, com mensagem pronta para mostrar. */
export class StatementError extends Error {}

/** UTF-8 quando válido; senão Windows-1252, comum em bancos brasileiros. */
export function decodeStatement(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const clip = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 120).trim();

/** "31/12/2026", "31-12-26" ou "2026-12-31" (com ou sem hora) para AAAA-MM-DD; null se não for uma data. */
export function parseDate(text: string): string | null {
  const value = text.trim();
  let y: number, m: number, d: number;
  const br = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})( \d{1,2}:\d{2}(:\d{2})?)?$/.exec(value);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})([T ].*)?$/.exec(value);
  if (br) [d, m, y] = [Number(br[1]), Number(br[3]), Number(br[4])];
  else if (isoDate) [y, m, d] = [Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3])];
  else return null;
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (y < 1990 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Valor de extrato: "-1.234,56", "R$ 50,00", "1234.56", "(10,00)", "50,00 D". Devolve null se não for dinheiro.
 * Quando há ponto e vírgula, o último é o decimal.
 */
export function parseMoney(text: string): number | null {
  let value = text.replace(/ |\s/g, '').replace(/−/g, '-').replace(/R\$/i, '');
  let sign = 1;
  const marker = /([DC])$/i.exec(value);
  if (marker) {
    value = value.slice(0, -1);
    if (marker[1].toUpperCase() === 'D') sign = -1;
  }
  if (/^\(.+\)$/.test(value)) {
    value = value.slice(1, -1);
    sign = -1;
  }
  if (value.endsWith('-')) value = `-${value.slice(0, -1)}`;
  if (value.startsWith('+')) value = value.slice(1);
  else if (value.startsWith('-')) {
    value = value.slice(1);
    sign = -1;
  }
  if (!/^\d[\d.,]*$/.test(value) && !/^[.,]\d{1,2}$/.test(value)) return null;

  const last = Math.max(value.lastIndexOf(','), value.lastIndexOf('.'));
  let integer = value;
  let fraction = '';
  if (last >= 0) {
    const separator = value[last];
    const digits = value.length - last - 1;
    const mixed = value.includes(separator === ',' ? '.' : ',');
    const repeated = value.indexOf(separator) !== last;
    // "1.234" e "1,234" são milhar; "1.234,5" e "12,34" têm decimal
    if (mixed || (!repeated && digits !== 3)) {
      integer = value.slice(0, last);
      fraction = value.slice(last + 1);
    }
  }
  if (fraction.length > 2) return null;
  const number = Number(`${integer.replace(/[.,]/g, '') || '0'}.${fraction || '0'}`);
  return Number.isFinite(number) && number < 1e13 ? sign * number : null;
}

interface RawLine { date: string; amount: number; description: string; id?: string }

/** Gera a identificação de cada linha; repetições iguais no mesmo arquivo recebem #2, #3… */
function withRefs(format: 'ofx' | 'csv', raw: RawLine[]): StatementLine[] {
  const seen = new Map<string, number>();
  return raw.map((line) => {
    const id = line.id?.trim();
    const key = id
      ? `${format}:${id.length > 100 ? `${id.slice(0, 50)}~${id.slice(-49)}` : id}`
      : `${format}:${line.date}|${Math.round(line.amount * 100)}|${plain(line.description).slice(0, 60)}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return { ref: count === 1 ? key : `${key}#${count}`, date: line.date, amount: line.amount, description: clip(line.description) || 'Lançamento sem descrição' };
  });
}

// ---------- OFX ----------

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (text: string) => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name]);

/** Vale para o OFX 1 (SGML, sem fechar as tags) e para o OFX 2 (XML). */
function parseOfx(text: string): RawLine[] {
  if (/<(CREDITCARDMSGSRSV1|CCSTMTRS)>/i.test(text)) {
    throw new StatementError('Este é um extrato de cartão de crédito. Compras no cartão são lançadas na tela Cartões.');
  }
  const lines: RawLine[] = [];
  for (const chunk of text.split(/<STMTTRN>/i).slice(1)) {
    const block = chunk.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
    const tag = (name: string) => unescape((new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '').trim());
    const posted = /^(\d{4})(\d{2})(\d{2})/.exec(tag('DTPOSTED'));
    const date = posted ? parseDate(`${posted[1]}-${posted[2]}-${posted[3]}`) : null;
    const amount = parseMoney(tag('TRNAMT'));
    if (!date || amount === null) throw new StatementError('O arquivo OFX tem um lançamento sem data ou valor legível.');
    if (amount === 0) continue;
    const name = tag('NAME');
    const memo = tag('MEMO');
    const description = !memo || plain(name).includes(plain(memo)) ? name : !name || plain(memo).includes(plain(name)) ? memo : `${name} - ${memo}`;
    lines.push({ date, amount, description, id: tag('FITID') || undefined });
  }
  return lines;
}

// ---------- CSV ----------

/** Separa em linhas e células, respeitando aspas (com quebra de linha e "" dentro). */
function cells(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

interface Columns { date: number; amount: number; credit: number; debit: number; sign: number; id: number; description: number[] }

function headerColumns(row: string[]): Columns | null {
  const names = row.map((c) => plain(c).replace(/ ?\(?r\$\)?/g, '').trim());
  const date = names.findIndex((n) => /^(data|date)\b/.test(n));
  if (date < 0) return null;
  const free = (i: number) => i !== date && !/^(data|date)\b|saldo/.test(names[i]);
  const first = (pattern: RegExp) => names.findIndex((n, i) => free(i) && pattern.test(n));
  const amount = first(/^(valor|amount|quantia)\b/);
  const credit = first(/credito|^entrada/);
  const debit = first(/debito|^saida/);
  if (amount < 0 && (credit < 0 || debit < 0)) return null;
  const sign = first(/^(tipo|natureza|d\/c|c\/d)/);
  const description = names.map((_, i) => i).filter((i) => free(i) && ![amount, credit, debit, sign].includes(i)
    && /descri|historico|lancamento|title|titulo|detalhe|memo|estabelecimento/.test(names[i]));
  return { date, amount, credit: amount < 0 ? credit : -1, debit: amount < 0 ? debit : -1, sign, id: first(/^(identificador|id|fitid)$/), description };
}

/** Sem cabeçalho: primeira data da linha, primeiro valor com centavos depois dela e o texto mais longo. */
function guessColumns(rows: string[][]): Columns | null {
  for (const row of rows) {
    const date = row.findIndex((c) => parseDate(c) !== null);
    if (date < 0) continue;
    const amount = row.findIndex((c, i) => i > date && /[.,]\d{2}\D?$/.test(c) && parseMoney(c) !== null);
    if (amount < 0) continue;
    const texts = row.map((c, i) => ({ i, length: i === date || i === amount || parseMoney(c) !== null || parseDate(c) ? 0 : c.length }))
      .sort((a, b) => b.length - a.length);
    return { date, amount, credit: -1, debit: -1, sign: -1, id: -1, description: texts[0]?.length ? [texts[0].i] : [] };
  }
  return null;
}

function readRows(rows: string[][]): RawLine[] {
  let start = 0;
  let columns: Columns | null = null;
  for (let i = 0; i < Math.min(rows.length, 40) && !columns; i += 1) {
    columns = headerColumns(rows[i]);
    if (columns) start = i + 1;
  }
  columns ??= guessColumns(rows);
  if (!columns) return [];
  const { date: dateCol, amount: amountCol, credit, debit, sign, id, description } = columns;

  const parsed: (RawLine & { marker: string })[] = [];
  for (const row of rows.slice(start)) {
    const date = parseDate(row[dateCol] ?? '');
    if (!date) continue;
    let amount: number | null;
    if (amountCol >= 0) amount = parseMoney(row[amountCol] ?? '');
    else {
      const plus = parseMoney(row[credit] ?? '');
      const minus = parseMoney(row[debit] ?? '');
      amount = plus ? Math.abs(plus) : minus ? -Math.abs(minus) : null;
    }
    const text = [...new Set(description.map((i) => row[i]?.trim()).filter(Boolean))].join(' - ');
    if (!amount || /^(s ?a ?l ?d ?o)( |$)/.test(plain(text))) continue;
    parsed.push({ date, amount, description: text, id: id >= 0 ? row[id] || undefined : undefined, marker: sign >= 0 ? plain(row[sign] ?? '') : '' });
  }
  // Valores sem sinal com uma coluna "D/C" ou "Débito/Crédito"
  const unsigned = parsed.every((l) => l.amount > 0);
  return parsed.map(({ marker, ...line }) => (unsigned && /^(d|debito|saida)$/.test(marker) ? { ...line, amount: -line.amount } : line));
}

function parseCsv(text: string): RawLine[] {
  // o separador certo é o que produz mais linhas com data e valor
  let best: string[][] = [];
  let score = 0;
  for (const delimiter of [';', '\t', ',']) {
    const rows = cells(text, delimiter);
    const good = rows.filter((r) => r.some((c) => parseDate(c)) && r.some((c) => parseDate(c) === null && parseMoney(c) !== null)).length;
    if (good > score) [best, score] = [rows, good];
  }
  return readRows(best);
}

export function parseStatement(content: string): { format: 'ofx' | 'csv'; lines: StatementLine[] } {
  const text = content.replace(/^﻿/, '');
  const format = /OFXHEADER|<OFX>/i.test(text.slice(0, 2000)) ? 'ofx' : 'csv';
  const raw = format === 'ofx' ? parseOfx(text) : parseCsv(text);
  if (raw.length === 0) {
    throw new StatementError('Não encontrei lançamentos neste arquivo. Exporte o extrato em OFX, ou em CSV com as colunas de data, descrição e valor.');
  }
  if (raw.length > MAX_LINES) {
    throw new StatementError(`O arquivo tem ${raw.length} lançamentos e o máximo é ${MAX_LINES}. Exporte um período menor.`);
  }
  return { format, lines: withRefs(format, raw) };
}
