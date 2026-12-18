// Tipos dos eventos e dos arquivos sincronizados. Sem dependência do Dexie, para o motor
// de regras continuar puro. Origem: replica/schema.ts (etapa architect).

// ---------------------------------------------------------------------------
// Tipos básicos

/** Dia lógico 'YYYY-MM-DD', no fuso do programa, virando às 03:00. */
export type DiaLogico = string;
/** Instante em milissegundos desde a época, UTC. */
export type Epoch = number;
/** ULID gerado no aparelho; ordena pelo tempo e evita duplicatas no merge. */
export type Ulid = string;

export type MissaoId =
  | 'despertar' | 'recolher' | 'forca' | 'cardio' | 'ingles' | 'direito' | 'leitura'
  | (string & {}); // missões criadas pelo Luca recebem um ULID

export type Atributo = 'forca' | 'vigor' | 'inteligencia' | 'linguagem' | 'sabedoria' | 'disciplina';
export type Esforco = 'leve' | 'medio' | 'pesado';
export type ModoMissao = 'cronometro' | 'checkin';
export type CategoriaAvulsa = 'faculdade' | 'pibic' | 'legal_tech' | 'outra';
export type VarianteTreino = 'academia' | 'casa';
export type GrupoTreino = 'empurrar' | 'puxar' | 'pernas' | 'livre';
/** 1 = segunda ... 7 = domingo (ISO 8601). */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** 'HH:MM' no fuso do programa. */
export type Hora = string;

export type Alvo =
  | { missao: MissaoId }
  | { avulsa: { titulo: string; categoria: CategoriaAvulsa; atributo: Atributo } };

// ---------------------------------------------------------------------------
// Eventos (fonte da verdade). Nunca alterados nem apagados.

interface EventoBase<T extends string, P> {
  id: Ulid;
  tipo: T;
  em: Epoch;            // quando o evento aconteceu (para check-in, o horário pontuado)
  dia: DiaLogico;       // dia lógico a que pertence (calculado na gravação)
  v: 1;                 // versão do formato do payload; mudou, ganha upcaster
  origem: 'seed' | 'app' | 'manual' | 'restauracao';
  p: P;
}

export type ProgramaCriado = EventoBase<'programa_criado', {
  inicio: DiaLogico;          // '2026-12-07'
  fim: DiaLogico;             // '2027-03-07'
  tz: string;                 // 'America/Cuiaba'
  virada: Hora;               // '03:00'
  /** Dia lógico a partir do qual esta virada vale (mudanças não reescrevem dias passados). Sem o campo: dia seguinte ao registro. */
  viradaDesde?: DiaLogico;
  passes: number;             // 3
  hardMode: true;
}>;

export type MissaoDefinida = EventoBase<'missao_definida', {
  missao: MissaoId;
  titulo: string;
  modo: ModoMissao;
  metaMin?: number;           // cronômetro
  alvoHora?: Hora;            // check-in
  janela?: { de: Hora; ate: Hora }; // check-in; 'ate' pode passar da meia-noite
  dias: DiaSemana[];
  esforco: Esforco;
  atributo: Atributo;
  vigenteDe: DiaLogico;       // edição vale a partir do dia seguinte; criação, do próprio dia
}>;

export type MissaoArquivada = EventoBase<'missao_arquivada', { missao: MissaoId; vigenteDe: DiaLogico }>;

export type CronometroIniciado = EventoBase<'cronometro_iniciado', {
  alvo: Alvo;
  sessao: Ulid;               // trechos da mesma sessão (pausa e retomada) compartilham este id
  variante?: VarianteTreino;
  grupo?: GrupoTreino;
}>;

export type CronometroParado = EventoBase<'cronometro_parado', {
  inicioId: Ulid;
  motivo: 'pausa' | 'fim' | 'troca' | 'teto' | 'virada';
}>;

export type TempoManual = EventoBase<'tempo_manual', { alvo: Alvo; minutos: number; nota?: string }>;
/** v1.2: avulsa de Força registrada em repetições (ex.: 120 de antebraço), sem tempo. */
export type RepeticoesRegistradas = EventoBase<'repeticoes_registradas', { alvo: Alvo; reps: number }>;

export type CheckIn = EventoBase<'checkin', {
  missao: 'despertar' | 'recolher' | MissaoId;
  desafio: { tipo: 'soma' | 'palavra'; acertou: true };
}>;

export type BancoUsado = EventoBase<'banco_usado', { missao: MissaoId; minutos: number }>;
export type PasseUsado = EventoBase<'passe_usado', Record<string, never>>;

export type RecessoDefinido = EventoBase<'recesso_definido', {
  recessoId: Ulid; inicio: DiaLogico; fim: DiaLogico | null;
}>;
export type RecessoEncerrado = EventoBase<'recesso_encerrado', { recessoId: Ulid; fim: DiaLogico }>;

export type TreinoRegistrado = EventoBase<'treino_registrado', {
  variante: VarianteTreino; grupos: GrupoTreino[]; facil?: boolean;
  /** v1.1: como foi o treino em casa; ajusta o nível de calistenia. */
  sensacao?: 'facil' | 'certo' | 'pesado';
}>;

export type SessaoCorrigida = EventoBase<'sessao_corrigida', { inicioId: Ulid; novoFim: Epoch }>;
export type Desfeito = EventoBase<'desfeito', { alvoId: Ulid }>;

// v1.1
export type BonusConcluido = EventoBase<'bonus_concluido', { bonus: string }>;
export type PontosDistribuidos = EventoBase<'pontos_distribuidos', { atributo: Atributo; qtd: number }>;
export type TituloEquipado = EventoBase<'titulo_equipado', { titulo: string | null }>;

/** v1.8: dispensa médica do dia. As missões físicas não cumpridas ficam dispensadas, sem falha, reposição nem XP. */
export type DispensaMedica = EventoBase<'dispensa_medica', { motivo?: string }>;

export type Evento =
  | ProgramaCriado | MissaoDefinida | MissaoArquivada
  | CronometroIniciado | CronometroParado | TempoManual | CheckIn
  | BancoUsado | PasseUsado | RecessoDefinido | RecessoEncerrado
  | TreinoRegistrado | SessaoCorrigida | Desfeito
  | BonusConcluido | PontosDistribuidos | TituloEquipado
  | RepeticoesRegistradas | DispensaMedica;

export type TipoEvento = Evento['tipo'];

/** Tipos que vão para config/eventos.json em vez de dias/<dia>.json. */
export const TIPOS_DE_CONFIG: ReadonlySet<TipoEvento> = new Set([
  'programa_criado', 'missao_definida', 'missao_arquivada', 'recesso_definido', 'recesso_encerrado',
]);

// ---------------------------------------------------------------------------
// Banco local

export interface Kv { k: string; v: unknown }
// chaves usadas: 'github.token' (nunca sincronizado nem exportado), 'github.dono',
// 'github.repo', 'sync.ultimo', 'persistencia', 'aviso.relogio'

export interface ArquivoSync {
  path: string;               // 'dias/2026-12-07.json' | 'config/eventos.json' | 'resumo.json'
  sha: string | null;         // último sha conhecido no GitHub
  sujo: 0 | 1;                // Dexie não indexa booleano
  enviadoEm: Epoch | null;
  /** Contador de mudanças locais; o sync só limpa 'sujo' se ninguém mexeu durante o envio. */
  rev?: number;
}

// ---------------------------------------------------------------------------
// Arquivos no repositório privado rotina-ferias-dados

export interface ArquivoDia {
  formato: 1;
  dia: DiaLogico;
  eventos: Evento[];
  resumo: ResumoDia;          // conveniência para leitura; a fonte é 'eventos'
}

export interface ArquivoConfig { formato: 1; eventos: Evento[] }

export interface ResumoDia {
  diaDoPrograma: number;      // 1..91
  semana: number;             // 1..13
  status: 'cumprido' | 'cumprido_com_banco' | 'passe' | 'falhou' | 'em_andamento';
  /** v1.8 */
  dispensaMedica?: boolean;
  minutosPorMissao: Record<string, number>;   // só minutos reais, sem banco
  bancoUsado: Record<string, number>;
  checkins: Partial<Record<'despertar' | 'recolher', { hora: Hora; pct: number } | null>>;
  avulsasMin: number;
  /** v1.2: repetições das avulsas de Força. */
  avulsasReps?: number;
  xp: number;                 // XP ganho no dia, já com penalidades
  penalidade: { missao: MissaoId; minutos: number; cumprida: boolean } | null;
  /** v1.1 */
  bonusCumpridas?: string[];
  calistenia?: { nivel: number; sensacao: 'facil' | 'certo' | 'pesado' | null };
}

export interface ResumoGeral {
  formato: 1;
  geradoEm: Epoch;
  hoje: DiaLogico;
  diaDoPrograma: number;
  xpTotal: number;
  nivel: number;
  rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  atributos: Record<Atributo, number>;
  sequencia: { atual: number; recorde: number };
  passesRestantes: number;
  banco: Record<string, { saldoMin: number; venceEm: DiaLogico | null }>;
  totaisMin: Record<string, number>;
  totaisPorSemana: Array<Record<string, number>>;
  dias: Record<DiaLogico, ResumoDia['status']>;
  /** v1.1 */
  calistenia?: { nivel: number; pontos: number };
  titulos?: string[];
}

