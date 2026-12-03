import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { api } from '@/src/services/api';
import { cancelarNotificacaoDaTarefa } from '@/src/services/notifications';
import { useAuth } from '@/src/contexts/AuthContext';
import type { Categoria, FiltroStatusTarefa, StatusTarefa, Tarefa } from '@/src/types/task';

function formatarData(data: string) {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarHora(hora: string) {
  return hora.slice(0, 5);
}

function corDeTextoSobre(cor: string | null) {
  const hex = (cor || '#2563eb').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#fff';

  const [r, g, b] = hex.match(/.{2}/g)!.map((parte) => parseInt(parte, 16));
  const luminancia = (r * 299 + g * 587 + b * 114) / 1000;

  return luminancia > 155 ? '#111827' : '#fff';
}

function obterStatusFiltro(tarefa: Tarefa): FiltroStatusTarefa {
  if (tarefa.status === 'concluida' || tarefa.status === 'cancelada') {
    return tarefa.status;
  }

  const [ano, mes, dia] = tarefa.data.split('-').map(Number);
  const [hora, minuto] = tarefa.hora_termino.split(':').map(Number);
  const prazo = new Date(ano, mes - 1, dia, hora, minuto || 0).getTime();

  return prazo < Date.now() ? 'pendente' : 'aberta';
}

const opcoesStatus: { valor: FiltroStatusTarefa; rotulo: string }[] = [
  { valor: 'aberta', rotulo: 'Em Aberto' },
  { valor: 'pendente', rotulo: 'Pendentes' },
  { valor: 'concluida', rotulo: 'Concluídas' },
  { valor: 'cancelada', rotulo: 'Canceladas' },
];

const rotulosStatus: Record<FiltroStatusTarefa, string> = {
  aberta: 'Em Aberto',
  pendente: 'Pendente',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export default function HomeScreen() {
  const router = useRouter();
  const { logout, user } = useAuth();
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [busca, setBusca] = useState('');
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<number[]>([]);
  const [statusSelecionados, setStatusSelecionados] = useState<FiltroStatusTarefa[]>(['aberta', 'pendente']);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarDados = useCallback(async () => {
    try {
      setErro('');
      setCarregando(true);
      const [tarefasApi, categoriasApi] = await Promise.all([
        api.listarTarefas(),
        api.listarCategorias(),
      ]);

      setTarefas(tarefasApi);
      setCategorias(categoriasApi);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao carregar tarefas.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, [carregarDados])
  );

  const tarefasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

      return tarefas.filter((tarefa) => {
      const bateBusca =
        !termo ||
        tarefa.nome.toLowerCase().includes(termo) ||
        (tarefa.descricao || '').toLowerCase().includes(termo);

      const bateCategoria =
        categoriasSelecionadas.length === 0 ||
        tarefa.categorias.some((categoria) => categoriasSelecionadas.includes(categoria.id));
      const bateStatus = statusSelecionados.includes(obterStatusFiltro(tarefa));

      return bateBusca && bateCategoria && bateStatus;
    }).sort((a, b) => {
      const inicioA = `${a.data}T${a.hora_inicio}`;
      const inicioB = `${b.data}T${b.hora_inicio}`;
      return inicioA.localeCompare(inicioB);
    });
  }, [busca, categoriasSelecionadas, statusSelecionados, tarefas]);

  function alternarCategoria(id: number) {
    setCategoriasSelecionadas((selecionadas) =>
      selecionadas.includes(id)
        ? selecionadas.filter((categoriaId) => categoriaId !== id)
        : [...selecionadas, id]
    );
  }

  function alternarStatus(status: FiltroStatusTarefa) {
    setStatusSelecionados((selecionados) =>
      selecionados.includes(status)
        ? selecionados.filter((item) => item !== status)
        : [...selecionados, status]
    );
  }

  function confirmarAlteracaoStatus(tarefa: Tarefa, status: Extract<StatusTarefa, 'concluida' | 'cancelada'>) {
    const rotulo = status === 'concluida' ? 'concluir' : 'cancelar';

    Alert.alert(`${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)} tarefa`, `Deseja ${rotulo} "${tarefa.nome}"?`, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: rotulo.charAt(0).toUpperCase() + rotulo.slice(1),
        style: status === 'cancelada' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            const atualizada = await api.atualizarTarefa(tarefa.id, { status });
            await cancelarNotificacaoDaTarefa(tarefa.id);
            setTarefas((atuais) => atuais.map((item) => item.id === tarefa.id ? atualizada : item));
          } catch (error) {
            Alert.alert('Erro', error instanceof Error ? error.message : 'Nao foi possivel alterar o status.');
          }
        },
      },
    ]);
  }

  function confirmarExclusao(tarefa: Tarefa) {
    Alert.alert('Excluir tarefa', `Deseja excluir "${tarefa.nome}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.excluirTarefa(tarefa.id);
            await cancelarNotificacaoDaTarefa(tarefa.id);
            carregarDados();
          } catch (error) {
            Alert.alert('Erro', error instanceof Error ? error.message : 'Erro ao excluir tarefa.');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Tarefas</Text>
          <Text style={styles.subtitle}>
            {user?.name ? `${user.name} - ` : ''}{tarefasFiltradas.length} tarefa(s)
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable style={styles.logoutButton} onPress={logout}>
            <Ionicons name="log-out-outline" size={22} color="#2563eb" />
          </Pressable>
          <Pressable style={styles.iconButton} onPress={() => router.push('/tarefas/nova' as never)}>
            <Ionicons name="add" size={26} color="#fff" />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color="#697586" />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar tarefas"
          placeholderTextColor="#697586"
          value={busca}
          onChangeText={setBusca}
        />
      </View>

      <Text style={[styles.filterLabel, styles.categoryFilterLabel]}>Categorias</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesScroll}
        contentContainerStyle={styles.categoriesBar}>
        <Pressable
          style={[styles.categoryChip, categoriasSelecionadas.length === 0 && styles.categoryChipActive]}
          onPress={() => setCategoriasSelecionadas([])}>
          <Text style={[styles.categoryChipText, categoriasSelecionadas.length === 0 && styles.categoryChipTextActive]}>
            Todas
          </Text>
        </Pressable>

        {categorias.map((categoria) => (
          <Pressable
            key={categoria.id}
            style={[
              styles.categoryChip,
              categoriasSelecionadas.includes(categoria.id) && {
                backgroundColor: categoria.cor || '#2563eb',
                borderColor: categoria.cor || '#2563eb',
              },
            ]}
            onPress={() => alternarCategoria(categoria.id)}>
            <Text
              style={[
                styles.categoryChipText,
                categoriasSelecionadas.includes(categoria.id) && {
                  color: corDeTextoSobre(categoria.cor),
                },
              ]}>
              {categoria.nome}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.filterLabel}>Status</Text>
      <View style={styles.statusFilters}>
        {opcoesStatus.map((opcao) => {
          const selecionado = statusSelecionados.includes(opcao.valor);

          return (
            <Pressable
              key={opcao.valor}
              style={[styles.statusChip, selecionado && styles.statusChipActive]}
              onPress={() => alternarStatus(opcao.valor)}>
              <Text style={[styles.statusChipText, selecionado && styles.statusChipTextActive]}>
                {opcao.rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {carregando ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      ) : erro ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{erro}</Text>
          <Pressable style={styles.secondaryButton} onPress={carregarDados}>
            <Text style={styles.secondaryButtonText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          style={styles.taskList}
          data={tarefasFiltradas}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.emptyText}>Nenhuma tarefa cadastrada.</Text>}
          renderItem={({ item }) => (
            <View
              style={[
                styles.taskCard,
                item.status === 'concluida' && styles.completedTaskCard,
                item.status === 'cancelada' && styles.cancelledTaskCard,
              ]}>
              <View style={styles.taskHeader}>
                <View style={styles.taskInfo}>
                  <Text style={styles.taskTitle}>{item.nome}</Text>
                  {!!item.descricao && <Text style={styles.taskDescription}>{item.descricao}</Text>}
                </View>

                <View style={styles.actions}>
                  <Pressable
                    style={styles.actionButton}
                    onPress={() => router.push(`/tarefas/${item.id}` as never)}>
                    <Ionicons name="create-outline" size={20} color="#2563eb" />
                  </Pressable>
                  <Pressable style={styles.actionButton} onPress={() => confirmarExclusao(item)}>
                    <Ionicons name="trash-outline" size={20} color="#dc2626" />
                  </Pressable>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={16} color="#475467" />
                <Text style={styles.metaText}>{formatarData(item.data)}</Text>
                <Ionicons name="time-outline" size={16} color="#475467" />
                <Text style={styles.metaText}>
                  {formatarHora(item.hora_inicio)} - {formatarHora(item.hora_termino)}
                </Text>
              </View>

              <View style={[styles.statusBadge, styles[`status_${obterStatusFiltro(item)}`]]}>
                <Text style={styles.statusBadgeText}>{rotulosStatus[obterStatusFiltro(item)]}</Text>
              </View>

              {item.status === 'aberta' && (
                <View style={styles.taskStatusActions}>
                  <Pressable
                    style={[styles.taskStatusButton, styles.completeButton]}
                    onPress={() => confirmarAlteracaoStatus(item, 'concluida')}>
                    <Ionicons name="checkmark-circle-outline" size={17} color="#15803d" />
                    <Text style={[styles.taskStatusButtonText, styles.completeButtonText]}>Concluir</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.taskStatusButton, styles.cancelButton]}
                    onPress={() => confirmarAlteracaoStatus(item, 'cancelada')}>
                    <Ionicons name="close-circle-outline" size={17} color="#b42318" />
                    <Text style={[styles.taskStatusButtonText, styles.cancelButtonText]}>Cancelar</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.tagRow}>
                {item.categorias.length > 0 ? (
                  item.categorias.map((categoria) => (
                    <View key={categoria.id} style={styles.tag}>
                      <View
                        style={[
                          styles.tagColor,
                          { backgroundColor: categoria.cor || '#94a3b8' },
                        ]}
                      />
                      <Text style={styles.tagText}>{categoria.nome}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.noCategoryText}>Sem categoria</Text>
                )}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 52,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    color: '#111827',
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: '#697586',
    fontSize: 14,
    marginTop: 2,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  logoutButton: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  searchBar: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    height: 46,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: '#111827',
    flex: 1,
    fontSize: 15,
  },
  categoriesBar: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 4,
  },
  categoriesScroll: {
    flexGrow: 0,
    marginTop: 2,
    marginBottom: 12,
  },
  categoryChip: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  categoryChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  categoryChipText: {
    color: '#475467',
    fontSize: 14,
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  filterLabel: {
    color: '#475467',
    fontSize: 13,
    fontWeight: '700',
    marginTop: -4,
    marginBottom: 6,
  },
  categoryFilterLabel: {
    marginTop: 14,
  },
  statusFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statusChip: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  statusChipActive: {
    backgroundColor: '#344054',
    borderColor: '#344054',
  },
  statusChipText: {
    color: '#475467',
    fontSize: 12,
    fontWeight: '600',
  },
  statusChipTextActive: {
    color: '#fff',
  },
  centerContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  errorText: {
    color: '#b42318',
    fontSize: 15,
    marginBottom: 12,
    textAlign: 'center',
  },
  secondaryButton: {
    borderColor: '#2563eb',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: '#2563eb',
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 24,
  },
  taskList: {
    flex: 1,
  },
  emptyText: {
    color: '#697586',
    fontSize: 15,
    marginTop: 32,
    textAlign: 'center',
  },
  taskCard: {
    backgroundColor: '#fff',
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 14,
  },
  completedTaskCard: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  cancelledTaskCard: {
    backgroundColor: '#fff1f2',
    borderColor: '#fda4af',
  },
  taskHeader: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  taskInfo: {
    flex: 1,
  },
  taskTitle: {
    color: '#111827',
    fontSize: 17,
    fontWeight: '700',
  },
  taskDescription: {
    color: '#475467',
    fontSize: 14,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
  },
  actionButton: {
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  metaText: {
    color: '#475467',
    fontSize: 13,
    marginRight: 8,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tag: {
    alignItems: 'center',
    backgroundColor: '#eef2f7',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tagColor: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  tagText: {
    color: '#344054',
    fontSize: 12,
    fontWeight: '600',
  },
  noCategoryText: {
    color: '#697586',
    fontSize: 13,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    marginTop: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  statusBadgeText: {
    color: '#344054',
    fontSize: 12,
    fontWeight: '700',
  },
  status_aberta: { backgroundColor: '#dbeafe' },
  status_pendente: { backgroundColor: '#fef3c7' },
  status_concluida: { backgroundColor: '#dcfce7' },
  status_cancelada: { backgroundColor: '#fee2e2' },
  taskStatusActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  taskStatusButton: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 10,
  },
  completeButton: {
    backgroundColor: '#dcfce7',
  },
  cancelButton: {
    backgroundColor: '#fee2e2',
  },
  taskStatusButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  completeButtonText: {
    color: '#166534',
  },
  cancelButtonText: {
    color: '#b42318',
  },
});
