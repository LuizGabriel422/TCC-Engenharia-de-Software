export interface Categoria {
  id: number;
  nome: string;
  cor: string | null;
}

export interface Tarefa {
  id: number;
  nome: string;
  descricao: string | null;
  data: string;
  hora_inicio: string;
  hora_termino: string;
  status: StatusTarefa;
  categorias: Categoria[];
}

export type StatusTarefa = 'aberta' | 'concluida' | 'cancelada';
export type FiltroStatusTarefa = StatusTarefa | 'pendente';

export interface TarefaPayload {
  nome: string;
  descricao?: string;
  data: string;
  hora_inicio: string;
  hora_termino: string;
  categoria_ids?: number[];
  status?: StatusTarefa;
}

export type TarefaUpdatePayload = Partial<TarefaPayload>;

export interface CategoriaPayload {
  nome: string;
  cor?: string;
}
