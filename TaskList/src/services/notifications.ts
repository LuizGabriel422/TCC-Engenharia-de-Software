import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Tarefa } from '@/src/types/task';

export async function configurarNotificacoes() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('tarefas', {
      name: 'Lembretes de tarefas',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
}

async function cancelarNotificacoesDaTarefa(tarefaId: number) {
  const agendadas = await Notifications.getAllScheduledNotificationsAsync();
  const daTarefa = agendadas.filter(
    (notificacao) => notificacao.content.data?.taskId === tarefaId
  );

  await Promise.all(
    daTarefa.map((notificacao) =>
      Notifications.cancelScheduledNotificationAsync(notificacao.identifier)
    )
  );
}

export async function agendarNotificacaoDaTarefa(tarefa: Tarefa) {
  await cancelarNotificacoesDaTarefa(tarefa.id);

  if (tarefa.status !== 'aberta') {
    return;
  }

  const [ano, mes, dia] = tarefa.data.split('-').map(Number);
  const [hora, minuto] = tarefa.hora_inicio.split(':').map(Number);
  const dataHora = new Date(ano, mes - 1, dia, hora, minuto, 0, 0);

  if (Number.isNaN(dataHora.getTime()) || dataHora.getTime() <= Date.now()) {
    return;
  }

  const permissoes = await Notifications.getPermissionsAsync();
  let status = permissoes.status;

  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }

  if (status !== 'granted') {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Tarefa começando',
      body: tarefa.nome,
      sound: 'default',
      data: { taskId: tarefa.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: dataHora,
      ...(Platform.OS === 'android' ? { channelId: 'tarefas' } : {}),
    },
  });
}

export async function cancelarNotificacaoDaTarefa(tarefaId: number) {
  await cancelarNotificacoesDaTarefa(tarefaId);
}
