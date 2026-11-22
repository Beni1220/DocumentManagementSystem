import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';
import { errorMessage, listDocuments, serverUrl } from '../api';
import { useServer } from '../server';
import { Button, colors, ui } from '../ui';

export default function Settings() {
  const { server, save } = useServer();
  const [address, setAddress] = useState(server);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    setError('');
    try {
      let url: string;
      try {
        url = serverUrl(address);
      } catch {
        throw new Error('Gib eine Serveradresse wie http://192.168.1.23:8080 ein.');
      }
      await listDocuments(url);
      await save(url);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={ui.page} keyboardShouldPersistTaps="handled">
      <Text style={ui.title}>Mit dem DMS verbinden</Text>
      <Text style={ui.muted}>Gib die lokale IP deines Laptops mit Port 8080 ein. Handy und Laptop müssen im selben Netzwerk sein.</Text>
      <Text style={ui.heading}>Serveradresse</Text>
      <TextInput accessibilityLabel="Serveradresse" style={ui.input} value={address} onChangeText={setAddress}
        autoCapitalize="none" autoCorrect={false} keyboardType="url" editable={!busy}
        placeholder="http://192.168.1.23:8080" placeholderTextColor={colors.muted} />
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button title={busy ? 'Verbindung wird geprüft …' : 'Verbinden'} disabled={busy || !address.trim()} onPress={connect} />
    </ScrollView>
  );
}
