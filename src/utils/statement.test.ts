import { describe, expect, it } from 'vitest';
import { decodeStatement, parseDate, parseMoney, parseStatement, StatementError } from './statement';

const summary = (content: string) => parseStatement(content).lines.map((l) => [l.date, l.amount, l.description]);

describe('valores e datas', () => {
  it('lê os formatos de valor dos bancos', () => {
    const cases: [string, number | null][] = [
      ['-1.234,56', -1234.56], ['R$ 50,00', 50], ['1234.56', 1234.56], ['1,234.56', 1234.56], ['1.234', 1234], ['12,5', 12.5],
      ['(10,00)', -10], ['50,00 D', -50], ['50,00C', 50], ['- R$ 7,90', -7.9], ['100-', -100], ['+3,00', 3],
      ['abc', null], ['', null], ['12,3456', null],
    ];
    for (const [text, expected] of cases) expect(parseMoney(text), text).toBe(expected);
  });

  it('lê datas brasileiras e ISO e recusa datas impossíveis', () => {
    expect(parseDate('05/03/2026')).toBe('2026-03-05');
    expect(parseDate('5/3/26')).toBe('2026-03-05');
    expect(parseDate('2026-03-05T10:00:00')).toBe('2026-03-05');
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('123456')).toBeNull();
  });
});

describe('CSV', () => {
  it('Nubank: vírgula como separador e identificador do banco', () => {
    const csv = 'Data,Valor,Identificador,Descrição\n05/03/2026,-50.00,abc-1,Compra no débito - Mercado\n06/03/2026,1200.00,abc-2,"Transferência recebida, João"\n';
    const { lines } = parseStatement(csv);
    expect(lines.map((l) => l.ref)).toEqual(['csv:abc-1', 'csv:abc-2']);
    expect(lines[1]).toMatchObject({ amount: 1200, description: 'Transferência recebida, João' });
  });

  it('com preâmbulo, ponto e vírgula, duas colunas de texto e linha de saldo', () => {
    const csv = [
      'Extrato Conta Corrente', 'Conta ;123456', 'Período ;01/03/2026 a 31/03/2026', 'Saldo ;R$ 10,00', '',
      'Data Lançamento;Histórico;Descrição;Valor;Saldo',
      '05/03/2026;Pix enviado;Maria;-1.234,56;100,00',
      '06/03/2026;Saldo do dia;;100,00;100,00',
    ].join('\r\n');
    expect(summary(csv)).toEqual([['2026-03-05', -1234.56, 'Pix enviado - Maria']]);
  });

  it('colunas separadas de crédito e débito', () => {
    const csv = 'Data;Histórico;Docto.;Crédito (R$);Débito (R$);Saldo (R$)\n05/03/26;SALARIO;1;3.000,00;;3.000,00\n06/03/26;ENERGIA;2;;-150,00;2.850,00\n07/03/26;AGUA;3;;80,00;2.770,00';
    expect(summary(csv)).toEqual([['2026-03-05', 3000, 'SALARIO'], ['2026-03-06', -150, 'ENERGIA'], ['2026-03-07', -80, 'AGUA']]);
  });

  it('valores sem sinal com coluna de tipo', () => {
    const csv = 'Data;Descrição;Valor;Tipo\n05/03/2026;Padaria;9,00;D\n06/03/2026;Venda;20,00;C';
    expect(summary(csv)).toEqual([['2026-03-05', -9, 'Padaria'], ['2026-03-06', 20, 'Venda']]);
  });

  it('sem cabeçalho', () => {
    expect(summary('05/03/2026;TARIFA BANCARIA;-12,90\n')).toEqual([['2026-03-05', -12.9, 'TARIFA BANCARIA']]);
  });

  it('duas compras iguais no mesmo dia recebem identificações diferentes e estáveis', () => {
    const csv = 'Data;Descrição;Valor\n05/03/2026;Café;-5,00\n05/03/2026;Café;-5,00';
    const refs = parseStatement(csv).lines.map((l) => l.ref);
    expect(refs).toEqual(['csv:2026-03-05|-500|cafe', 'csv:2026-03-05|-500|cafe#2']);
    expect(parseStatement(csv).lines.map((l) => l.ref)).toEqual(refs);
  });

  it('arquivo sem lançamentos dá uma mensagem clara', () => {
    expect(() => parseStatement('nome;idade\nAna;30')).toThrow(StatementError);
  });
});

describe('OFX', () => {
  const sgml = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260305120000[-3:BRT]
<TRNAMT>-45.90
<FITID>0001
<MEMO>PADARIA P&amp;B
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260306
<TRNAMT>100,00
<FITID>0001
<NAME>PIX RECEBIDO
<MEMO>Ana
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

  it('lê SGML sem tags fechadas e diferencia identificações repetidas', () => {
    const { format, lines } = parseStatement(sgml);
    expect(format).toBe('ofx');
    expect(lines).toEqual([
      { ref: 'ofx:0001', date: '2026-03-05', amount: -45.9, description: 'PADARIA P&B' },
      { ref: 'ofx:0001#2', date: '2026-03-06', amount: 100, description: 'PIX RECEBIDO - Ana' },
    ]);
  });

  it('lê XML', () => {
    const xml = '<?xml version="1.0"?><?OFX OFXHEADER="200"?><OFX><BANKTRANLIST><STMTTRN><DTPOSTED>20260305</DTPOSTED><TRNAMT>-1.00</TRNAMT><FITID>a</FITID><MEMO>Tarifa</MEMO></STMTTRN></BANKTRANLIST></OFX>';
    expect(summary(xml)).toEqual([['2026-03-05', -1, 'Tarifa']]);
  });

  it('recusa extrato de cartão de crédito', () => {
    expect(() => parseStatement('<OFX><CREDITCARDMSGSRSV1></CREDITCARDMSGSRSV1></OFX>')).toThrow(/cartão/);
  });
});

it('decodifica arquivos em Windows-1252', () => {
  const bytes = new Uint8Array([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]);
  expect(decodeStatement(bytes.buffer)).toBe('Descrição');
});
