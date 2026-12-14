// Ícones do Lucide (licença ISC). Um mapa só, para as telas não escolherem ícone por conta própria.
import {
  Activity, Dumbbell, Flame, Sun, HeartPulse, Scale, Languages, BookOpen, ShieldCheck,
  Sunrise, Moon, Bike, Briefcase, Footprints,
} from 'lucide-preact';
import type { ComponentType } from 'preact';

export type Atributo = 'forca' | 'vigor' | 'inteligencia' | 'linguagem' | 'sabedoria' | 'disciplina';
export type Esforco = 'leve' | 'medio' | 'pesado';

type Icon = ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>;

export const ATRIBUTOS: Record<Atributo, { nome: string; icon: Icon }> = {
  forca: { nome: 'Força', icon: Dumbbell },
  vigor: { nome: 'Vigor', icon: HeartPulse },
  inteligencia: { nome: 'Inteligência', icon: Scale },
  linguagem: { nome: 'Linguagem', icon: Languages },
  sabedoria: { nome: 'Sabedoria', icon: BookOpen },
  disciplina: { nome: 'Disciplina', icon: ShieldCheck },
};

/** Ícone por missão; cai no ícone do atributo quando a missão é nova. */
export const ICONE_MISSAO: Record<string, Icon> = {
  despertar: Sunrise,
  recolher: Moon,
  forca: Dumbbell,
  cardio: Bike,
  cardio_forte: Flame,
  abdomen: Activity,
  treino_b: Footprints,
  matinais: Sun,
  ingles: Languages,
  direito: Scale,
  leitura: BookOpen,
  avulsa: Briefcase,
};

export const ESFORCO_NOME: Record<Esforco, string> = { leve: 'leve', medio: 'médio', pesado: 'pesado' };
