import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ColorPicker, { BrightnessSlider, HueCircular, Panel1 } from 'reanimated-color-picker';
import type { ColorFormatsObject } from 'reanimated-color-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { api } from '@/src/services/api';
import type { CategoriaPayload } from '@/src/types/task';

const coresSugeridas = ['#2563eb', '#16a34a', '#dc2626', '#ca8a04', '#7c3aed', '#0891b2'];
export default function CategoriaFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categoriaId = id ? Number(id) : null;
  const editando = Number.isFinite(categoriaId);

  const [form, setForm] = useState<CategoriaPayload>({ nome: '', cor: '#2563eb' });
  const [carregando, setCarregando] = useState(Boolean(editando));
  const [salvando, setSalvando] = useState(false);
  const [paletaAberta, setPaletaAberta] = useState(false);
  const [corTemporaria, setCorTemporaria] = useState(form.cor || '#2563eb');

  function atualizarCorTemporaria(cor: ColorFormatsObject) {
    setCorTemporaria(cor.hex.toUpperCase());
  }

  useEffect(() => {
    async function carregarCategoria() {
      if (!editando || !categoriaId) {
        setCarregando(false);
        return;
      }

      try {
        setCarregando(true);
        const categoria = await api.buscarCategoria(categoriaId);
        setForm({ nome: categoria.nome, cor: categoria.cor || '#2563eb' });
      } catch (error) {
        Alert.alert('Erro', error instanceof Error ? error.message : 'Erro ao carregar categoria.');
      } finally {
        setCarregando(false);
      }
    }

    carregarCategoria();
  }, [editando, categoriaId]);

  async function salvar() {
    if (!form.nome.trim()) {
      Alert.alert('Campo obrigatorio', 'Preencha o nome da categoria.');
      return;
    }

    try {
      setSalvando(true);
      const payload = {
        nome: form.nome.trim(),
        cor: form.cor?.trim() || '',
      };

      if (editando && categoriaId) {
        await api.atualizarCategoria(categoriaId, payload);
      } else {
        await api.criarCategoria(payload);
      }

      router.back();
    } catch (error) {
      Alert.alert('Erro', error instanceof Error ? error.message : 'Erro ao salvar categoria.');
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.centerContent}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Nome</Text>
      <TextInput
        style={styles.input}
        placeholder="Ex: Estudo"
        placeholderTextColor="#697586"
        value={form.nome}
        onChangeText={(valor) => setForm((atual) => ({ ...atual, nome: valor }))}
      />

      <Text style={styles.label}>Cor</Text>
      <TextInput
        autoCapitalize="none"
        style={styles.input}
        placeholder="#2563eb"
        placeholderTextColor="#697586"
        value={form.cor}
        onChangeText={(valor) => setForm((atual) => ({ ...atual, cor: valor }))}
      />

      <View style={styles.colorList}>
        {coresSugeridas.map((cor) => (
          <Pressable
            key={cor}
            style={[
              styles.colorButton,
              { backgroundColor: cor },
              form.cor?.toLowerCase() === cor && styles.colorButtonActive,
            ]}
            onPress={() => setForm((atual) => ({ ...atual, cor }))}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Abrir paleta de cores"
          style={styles.paletteButton}
          onPress={() => {
            setCorTemporaria(form.cor || '#2563eb');
            setPaletaAberta(true);
          }}>
          <Ionicons name="color-palette-outline" size={23} color="#344054" />
        </Pressable>
      </View>

      <Modal
        animationType="fade"
        transparent
        visible={paletaAberta}
        onRequestClose={() => setPaletaAberta(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.paletteModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Escolha uma cor</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar paleta"
                style={styles.closeButton}
                onPress={() => setPaletaAberta(false)}>
                <Ionicons name="close" size={22} color="#475467" />
              </Pressable>
            </View>
            <ColorPicker
              value={corTemporaria}
              onChangeJS={atualizarCorTemporaria}
              onCompleteJS={atualizarCorTemporaria}
              style={styles.colorPicker}
              thumbSize={22}
              sliderThickness={22}
              boundedThumb>
              <HueCircular
                style={styles.hueRing}
                containerStyle={styles.hueRingContainer}
                thumbShape="pill">
                <Panel1 style={styles.colorPanel} />
              </HueCircular>
              <BrightnessSlider style={styles.brightnessSlider} />
            </ColorPicker>

            <View style={styles.colorPreviewRow}>
              <View style={[styles.colorPreview, { backgroundColor: corTemporaria }]} />
              <Text style={styles.colorCode}>{corTemporaria}</Text>
              <Pressable
                style={styles.applyColorButton}
                onPress={() => {
                  setForm((atual) => ({ ...atual, cor: corTemporaria }));
                  setPaletaAberta(false);
                }}>
                <Text style={styles.applyColorText}>Usar cor</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Pressable
        style={[styles.saveButton, salvando && styles.buttonDisabled]}
        disabled={salvando}
        onPress={salvar}>
        {salvando ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveButtonText}>
            {editando ? 'Salvar alteracoes' : 'Criar categoria'}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerContent: {
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    flex: 1,
    justifyContent: 'center',
  },
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  label: {
    color: '#344054',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    fontSize: 15,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  colorList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  colorButton: {
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    height: 40,
    width: 40,
  },
  colorButtonActive: {
    borderColor: '#111827',
    borderWidth: 3,
  },
  paletteButton: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  paletteModal: {
    backgroundColor: '#fff',
    borderRadius: 8,
    maxWidth: 360,
    padding: 16,
    width: '100%',
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '700',
  },
  closeButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  colorPicker: {
    alignItems: 'center',
    gap: 18,
    width: '100%',
  },
  hueRing: {
    alignSelf: 'center',
    height: 264,
    width: 264,
  },
  hueRingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorPanel: {
    alignSelf: 'center',
    borderRadius: 100,
    height: '70%',
    width: '70%',
  },
  brightnessSlider: {
    alignSelf: 'center',
    borderRadius: 12,
    width: '100%',
  },
  colorPreviewRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  colorPreview: {
    borderColor: '#d8dee8',
    borderRadius: 8,
    borderWidth: 1,
    height: 34,
    width: 34,
  },
  colorCode: {
    color: '#344054',
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  applyColorButton: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  applyColorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 8,
    height: 48,
    justifyContent: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
