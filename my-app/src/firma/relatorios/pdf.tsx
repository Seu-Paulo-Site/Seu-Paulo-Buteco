import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { reais, formatarCnpj } from '../lib/formatos';
import { dataCurta, dataHoraDe, dataPorExtenso, DIAS_CURTOS, diaDaSemana, agora } from '../lib/tempo';
import type { Extrato } from '../servicos/fechamento';

// Logo oficial (a colorida, para papel branco). Vai junto do bundle pelo outputFileTracingIncludes.
let logo: Buffer | null = null;
const lerLogo = () => (logo ??= readFileSync(path.join(process.cwd(), 'public', 'logo.png')));

const TINTA = '#121010';
const VERMELHO = '#a42129';
const CINZA = '#6b5e57';
const LINHA = '#e3dacb';

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 40, fontFamily: 'Helvetica', fontSize: 9.5, color: TINTA },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  logo: { width: 112 },
  titulo: { fontFamily: 'Helvetica-Bold', fontSize: 18, textTransform: 'uppercase', letterSpacing: 0.4 },
  sub: { color: CINZA, marginTop: 3 },
  caixa: { flexDirection: 'row', gap: 10, marginVertical: 14 },
  numero: { flex: 1, borderWidth: 1, borderColor: LINHA, borderRadius: 6, padding: 10 },
  numeroValor: { fontFamily: 'Helvetica-Bold', fontSize: 16, marginTop: 4 },
  secao: { fontFamily: 'Helvetica-Bold', fontSize: 11, marginTop: 16, marginBottom: 6, color: VERMELHO },
  linha: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: LINHA, paddingVertical: 4 },
  cab: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: TINTA, paddingBottom: 4, fontFamily: 'Helvetica-Bold' },
  rodape: { position: 'absolute', bottom: 22, left: 40, right: 40, flexDirection: 'row', justifyContent: 'space-between', color: CINZA, fontSize: 8 },
  riscado: { color: CINZA, textDecoration: 'line-through' },
});

const col = (w: number | string, extra: object = {}) => ({ width: w, ...extra });

function Rodape({ texto }: { texto: string }) {
  return (
    <View style={s.rodape} fixed>
      <Text>{texto}</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

function Fechamento({ x }: { x: Extrato }) {
  const situacao = x.fechamento?.status === 'pago' ? 'Pago' : x.fechamento?.status === 'enviado' ? 'Enviado, aguardando pagamento' : 'Em aberto';
  return (
    <Document title={`Fechamento ${x.empresa.nomeFantasia} ${x.competencia}`} author="Seu Paulo Buteco" creator="Seu Paulo Empresas">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo}>
          <View>
            <Text style={s.titulo}>Fechamento do almoço</Text>
            <Text style={[s.sub, { fontSize: 12, color: TINTA, marginTop: 6 }]}>{x.empresa.razaoSocial}</Text>
            <Text style={s.sub}>CNPJ {formatarCnpj(x.empresa.cnpj)} · {x.titulo}</Text>
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- Image do react-pdf não tem alt */}
          <Image src={lerLogo()} style={s.logo} />
        </View>

        <View style={s.caixa}>
          <View style={s.numero}>
            <Text style={{ color: CINZA }}>Refeições</Text>
            <Text style={s.numeroValor}>{x.quantidade}</Text>
          </View>
          <View style={s.numero}>
            <Text style={{ color: CINZA }}>Total a pagar</Text>
            <Text style={[s.numeroValor, { color: VERMELHO }]}>{reais(x.totalCentavos)}</Text>
          </View>
          <View style={s.numero}>
            <Text style={{ color: CINZA }}>Situação</Text>
            <Text style={[s.numeroValor, { fontSize: 11 }]}>{situacao}</Text>
          </View>
        </View>
        <Text style={{ color: CINZA }}>
          {x.convidados > 0 ? `Inclui ${x.convidados} ${x.convidados === 1 ? 'convidado' : 'convidados'}. ` : ''}
          {x.manuais > 0 ? `${x.manuais} registradas manualmente no balcão (funcionário sem celular). ` : ''}
          {x.canceladas.length > 0 ? `${x.canceladas.length} cancelada(s) pelo restaurante, fora da conta.` : ''}
        </Text>

        <Text style={s.secao}>Dia a dia</Text>
        <View style={s.cab}>
          <Text style={col('30%')}>Data</Text>
          <Text style={col('20%')}>Dia</Text>
          <Text style={col('20%', { textAlign: 'right' })}>Refeições</Text>
          <Text style={col('30%', { textAlign: 'right' })}>Valor</Text>
        </View>
        {x.porDia.map((d) => (
          <View key={d.data} style={s.linha} wrap={false}>
            <Text style={col('30%')}>{dataCurta(d.data)}</Text>
            <Text style={col('20%')}>{DIAS_CURTOS[diaDaSemana(d.data)]}</Text>
            <Text style={col('20%', { textAlign: 'right' })}>{d.quantidade}</Text>
            <Text style={col('30%', { textAlign: 'right' })}>{reais(d.totalCentavos)}</Text>
          </View>
        ))}
        <View style={[s.linha, { fontFamily: 'Helvetica-Bold', borderBottomWidth: 0 }]} wrap={false}>
          <Text style={col('50%')}>Total</Text>
          <Text style={col('20%', { textAlign: 'right' })}>{x.quantidade}</Text>
          <Text style={col('30%', { textAlign: 'right' })}>{reais(x.totalCentavos)}</Text>
        </View>

        <Text style={s.secao} break>
          Funcionário a funcionário
        </Text>
        <View style={s.cab}>
          <Text style={col('45%')}>Nome</Text>
          <Text style={col('25%')}>Setor</Text>
          <Text style={col('12%', { textAlign: 'right' })}>Refeições</Text>
          <Text style={col('18%', { textAlign: 'right' })}>Valor</Text>
        </View>
        {x.porPessoa.map((p, i) => (
          <View key={i} style={s.linha} wrap={false}>
            <Text style={col('45%')}>{p.nome}</Text>
            <Text style={col('25%', { color: CINZA })}>{p.convidado ? 'Convidado' : (p.setor ?? '')}</Text>
            <Text style={col('12%', { textAlign: 'right' })}>{p.quantidade}</Text>
            <Text style={col('18%', { textAlign: 'right' })}>{reais(p.totalCentavos)}</Text>
          </View>
        ))}

        <Text style={s.secao} break>
          Todas as refeições
        </Text>
        <View style={s.cab}>
          <Text style={col('14%')}>Data</Text>
          <Text style={col('9%')}>Hora</Text>
          <Text style={col('47%')}>Nome</Text>
          <Text style={col('15%')}>Registro</Text>
          <Text style={col('15%', { textAlign: 'right' })}>Valor</Text>
        </View>
        {x.refeicoes.map((r) => (
          <View key={r.id} style={s.linha} wrap={false}>
            <Text style={col('14%', r.status === 'cancelada' ? s.riscado : {})}>{dataCurta(r.data)}</Text>
            <Text style={col('9%')}>{r.hora}</Text>
            <Text style={col('47%', r.status === 'cancelada' ? s.riscado : {})}>
              {r.nome}
              {r.status === 'cancelada' ? `  (cancelada: ${r.motivoCancelamento ?? ''})` : ''}
            </Text>
            <Text style={col('15%', { color: CINZA })}>{r.metodo === 'qr' ? 'QR + assinatura' : r.metodo === 'manual' ? 'Manual' : 'Convidado'}</Text>
            <Text style={col('15%', { textAlign: 'right' })}>{r.status === 'cancelada' ? '—' : reais(r.valorCentavos)}</Text>
          </View>
        ))}

        <Rodape texto={`Seu Paulo Buteco · R. Milton Viêra Pinto, 16, Angola, Betim/MG · gerado em ${dataHoraDe(agora())}`} />
      </Page>
    </Document>
  );
}

export function gerarPdfFechamento(x: Extrato) {
  return renderToBuffer(<Fechamento x={x} />);
}

/* --------------------------------------------------------------- a folha */

export type LinhaFolhaPdf = { nome: string; hora: string; assinatura: Buffer | null };

/** A folha de sempre ("LISTA ALMOÇO <EMPRESA> <DATA>"), agora gerada pelo sistema. */
function Folha({ empresa, data, linhas }: { empresa: string; data: string; linhas: LinhaFolhaPdf[] }) {
  const total = Math.max(30, linhas.length);
  return (
    <Document title={`Lista almoço ${empresa} ${dataCurta(data)}`} author="Seu Paulo Buteco">
      <Page size="A4" style={s.pagina}>
        <View style={[s.topo, { alignItems: 'center' }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo}>
              Lista almoço {empresa} {dataCurta(data)}
            </Text>
            <Text style={s.sub}>{dataPorExtenso(data)} · {linhas.length} refeições · gerada pelo Seu Paulo Empresas</Text>
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- Image do react-pdf não tem alt */}
          <Image src={lerLogo()} style={{ width: 90 }} />
        </View>
        <View style={s.cab}>
          <Text style={col('9%', { textAlign: 'center' })}>QNT.</Text>
          <Text style={col('51%')}>NOME</Text>
          <Text style={col('40%')}>ASSINATURA</Text>
        </View>
        {Array.from({ length: total }, (_, i) => {
          const l = linhas[i];
          return (
            <View key={i} style={[s.linha, { height: 21, alignItems: 'center', paddingVertical: 0 }]} wrap={false}>
              <Text style={col('9%', { textAlign: 'center', color: CINZA })}>{i + 1}</Text>
              <Text style={col('51%')}>
                {l?.nome ?? ''}
                {l ? <Text style={{ color: CINZA, fontSize: 8 }}>{`  ${l.hora}`}</Text> : null}
              </Text>
              <View style={col('40%')}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- Image do react-pdf não tem alt */}
                {l?.assinatura ? <Image src={l.assinatura} style={{ height: 19, objectFit: 'contain', objectPosition: 'left' }} /> : null}
              </View>
            </View>
          );
        })}
        <Rodape texto="Seu Paulo Buteco · Betim/MG" />
      </Page>
    </Document>
  );
}

export function gerarPdfFolha(empresa: string, data: string, linhas: LinhaFolhaPdf[]) {
  return renderToBuffer(<Folha empresa={empresa} data={data} linhas={linhas} />);
}
