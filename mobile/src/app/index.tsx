import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { errorMessage, listDocuments, type DocumentRow } from '../api';
import { useServer } from '../server';
import { Button, colors, ui } from '../ui';

export default function Documents() {
  const { server, ready } = useServer();
  const [input, setInput] = useState('');
  const [searchRequest, setSearchRequest] = useState({ query: '' });
  const [items, setItems] = useState<DocumentRow[]>([]);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(true);
  const { query } = searchRequest;

  useEffect(() => {
    if (ready && !server) router.replace('/settings');
  }, [ready, server]);

  useFocusEffect(useCallback(() => {
    if (!server) return;
    let active = true;
    setBusy(true);
    setLoadError('');
    listDocuments(server, searchRequest.query)
      .then((documents) => { if (active) setItems(documents); })
      .catch((error) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [server, searchRequest]));

  if (!server) return <ActivityIndicator color={colors.primary} />;
  const shortQuery = input.trim().length > 0 && input.trim().length < 3;

  function search() {
    if (shortQuery) return;
    setSearchRequest({ query: input.trim() });
  }

  function refresh() {
    setSearchRequest({ query });
  }

  return (
    <FlatList
      data={busy || loadError ? [] : items}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={ui.page}
      keyboardShouldPersistTaps="handled"
      refreshing={busy}
      onRefresh={refresh}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Text style={ui.title}>Dokumente</Text>
          <View style={ui.row}>
            <Button title="PDF hochladen" onPress={() => router.push('/upload')} />
            <Button title="Server ändern" secondary onPress={() => router.push('/settings')} />
          </View>
          <TextInput accessibilityLabel="Suchbegriff" style={ui.input} placeholder="Dokumente durchsuchen"
            placeholderTextColor={colors.muted} value={input} onChangeText={setInput}
            returnKeyType="search" onSubmitEditing={search} />
          {shortQuery && <Text style={ui.muted}>Gib mindestens drei Zeichen ein.</Text>}
          <View style={ui.row}>
            <Button title="Suchen" onPress={search} disabled={shortQuery} />
            {query ? <Button title="Alle anzeigen" secondary onPress={() => { setInput(''); setSearchRequest({ query: '' }); }} /> : null}
          </View>
          {query ? <Text style={ui.muted}>Suche nach „{query}“</Text> : null}
          {loadError ? <Text accessibilityRole="alert" style={ui.error}>{loadError}</Text> : null}
        </View>
      }
      ListEmptyComponent={busy ? <ActivityIndicator color={colors.primary} /> :
        loadError ? <Button title="Erneut laden" secondary onPress={refresh} /> :
        <Text style={ui.muted}>{query ? 'Keine Treffer.' : 'Noch keine Dokumente vorhanden.'}</Text>}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" style={ui.card} onPress={() => router.push({
          pathname: '/documents/[id]', params: { id: String(item.id) },
        })}>
          <Text style={ui.heading}>{item.fileName}</Text>
          {item.description ? <Text style={ui.muted} numberOfLines={2}>{item.description}</Text> : null}
        </Pressable>
      )}
    />
  );
}
