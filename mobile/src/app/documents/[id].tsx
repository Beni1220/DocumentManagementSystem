import { File, Paths } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, Text, View } from 'react-native';
import { deleteDocument, documentPdfUrl, errorMessage, getDocument, type DocumentItem } from '../../api';
import { useServer } from '../../server';
import { Button, colors, ui } from '../../ui';

export default function DocumentDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { server } = useServer();
  const [document, setDocument] = useState<DocumentItem>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState<'preview' | 'delete'>();
  const actionRunning = useRef(false);

  useEffect(() => {
    if (!server || !id) return;
    let active = true;
    getDocument(server, id)
      .then((item) => { if (active) setDocument(item); })
      .catch((failure) => { if (active) setError(errorMessage(failure)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [server, id, revision]);

  function refresh() {
    setBusy(true);
    setError('');
    setRevision((value) => value + 1);
  }

  async function previewPdf() {
    if (!document || actionRunning.current) return;
    actionRunning.current = true;
    setAction('preview');
    setError('');
    try {
      const url = documentPdfUrl(server, id);
      const target = new File(Paths.cache, `dms-${document.id}-${Date.now()}.pdf`);
      const file = await File.downloadFileAsync(url, target);
      try {
        await file.preview({ title: document.fileName, mimeType: 'application/pdf' });
      } catch {
        await Linking.openURL(url);
      }
    } catch {
      setError('Das PDF konnte nicht geöffnet werden. Prüfe die Serververbindung.');
    } finally {
      actionRunning.current = false;
      setAction(undefined);
    }
  }

  async function remove() {
    if (actionRunning.current) return;
    actionRunning.current = true;
    setAction('delete');
    setError('');
    try {
      await deleteDocument(server, id);
      router.dismissTo('/');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      actionRunning.current = false;
      setAction(undefined);
    }
  }

  function confirmDelete() {
    Alert.alert('Dokument löschen?', `„${document?.fileName}“ wird dauerhaft gelöscht.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: remove },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={ui.page}>
      {busy && !document ? <ActivityIndicator color={colors.primary} /> : null}
      {document && (
        <>
          <Text style={ui.title}>{document.fileName}</Text>
          <Text style={ui.muted}>Hochgeladen am {new Date(document.uploadedAt).toLocaleDateString('de-AT')}</Text>
          {document.description ? <Text style={ui.text}>{document.description}</Text> : null}
          {document.sizeInBytes > 0 && (
            <Button title={action === 'preview' ? 'PDF wird geöffnet …' : 'PDF öffnen'}
              disabled={busy || !!action} onPress={previewPdf} />
          )}
          <View style={ui.card}>
            <Text style={ui.heading}>Zusammenfassung</Text>
            <Text style={document.summary ? ui.text : ui.muted}>{document.summary || 'Zusammenfassung noch nicht verfügbar.'}</Text>
          </View>
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button title={busy ? 'Wird geladen …' : 'Aktualisieren'} secondary disabled={busy || !!action}
        onPress={refresh} />
      {document && <Button title={action === 'delete' ? 'Wird gelöscht …' : 'Dokument löschen'}
        secondary disabled={busy || !!action} onPress={confirmDelete} />}
    </ScrollView>
  );
}
