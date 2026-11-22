import * as DocumentPicker from 'expo-document-picker';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, ScrollView, Text, TextInput } from 'react-native';
import { errorMessage, uploadDocument } from '../api';
import { useServer } from '../server';
import { Button, colors, ui } from '../ui';

export default function Upload() {
  const { server } = useServer();
  const [pdf, setPdf] = useState<DocumentPicker.DocumentPickerAsset>();
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const uploading = useRef(false);

  async function pick() {
    setError('');
    setPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        // Android grants access to the selected content URI. iOS needs the cached copy.
        copyToCacheDirectory: Platform.OS !== 'android',
      });
      if (!result.canceled) setPdf(result.assets[0]);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPicking(false);
    }
  }

  async function send() {
    if (!server || !pdf || uploading.current) return;
    uploading.current = true;
    setBusy(true);
    setError('');
    try {
      const document = await uploadDocument(server, pdf, description);
      router.replace({ pathname: '/documents/[id]', params: { id: String(document.id) } });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      uploading.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={ui.page} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ gestureEnabled: !busy, headerBackVisible: !busy }} />
      <Text style={ui.title}>Neues Dokument</Text>
      <Button title={pdf ? 'Anderes PDF auswählen' : 'PDF auswählen'} secondary disabled={busy || picking} onPress={pick} />
      {pdf && <Text style={ui.heading}>{pdf.name}</Text>}
      <Text style={ui.heading}>Beschreibung (optional)</Text>
      <TextInput style={ui.input} accessibilityLabel="Beschreibung" value={description} onChangeText={setDescription}
        multiline editable={!busy} placeholder="Beschreibung eingeben" placeholderTextColor={colors.muted} />
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button title={busy ? 'Wird hochgeladen …' : 'Hochladen'} disabled={!pdf || !server || busy || picking} onPress={send} />
    </ScrollView>
  );
}
