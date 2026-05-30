import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextField } from '../components/TextField';
import { getTemplate, putTemplate } from '../lib/storage';
import { colors, spacing, typography } from '../theme';

export function ComposeScreen() {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [resumeUri, setResumeUri] = useState('');
  const [resumeName, setResumeName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const load = useCallback(async () => {
    const t = await getTemplate();
    setSubject(t.subject);
    setBody(t.body);
    setResumeUri(t.resume_uri);
    setResumeName(t.resume_name);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onSave = async () => {
    if (!subject.trim() || !body.trim()) {
      Alert.alert('Missing', 'Subject and body are both required.');
      return;
    }
    setSaving(true);
    await putTemplate({ subject, body });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
    setSaving(false);
  };

  const onPickResume = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/msword',
             'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return;
    const file = result.assets?.[0];
    if (!file) return;

    setUploading(true);
    try {
      // Copy to permanent app directory so URI stays valid
      const dest = FileSystem.documentDirectory + file.name;
      await FileSystem.copyAsync({ from: file.uri, to: dest });

      await putTemplate({ resume_uri: dest, resume_name: file.name });
      setResumeUri(dest);
      setResumeName(file.name);
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not save resume');
    } finally {
      setUploading(false);
    }
  };

  const onRemoveResume = () => {
    Alert.alert('Remove resume?', 'The resume will be removed from the template.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          await putTemplate({ resume_uri: '', resume_name: '' });
          setResumeUri('');
          setResumeName('');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={typography.title}>Compose</Text>
          <Text style={typography.muted}>
            One template for all emails. Use {'{{company}}'} and {'{{role}}'} as placeholders.
          </Text>
        </View>

        <Card>
          <Text style={typography.heading}>Email template</Text>
          <Text style={[typography.muted, { marginBottom: 4 }]}>
            💡 {'{{company}}'} and {'{{role}}'} will be replaced per email
          </Text>
          <TextField
            label="Subject"
            placeholder="Application for {{role}} role"
            value={subject}
            onChangeText={setSubject}
            editable={!loading}
          />
          <TextField
            label="Body"
            placeholder={'Hi {{company}} team,\n\nI am keen to apply...\n\nRegards,\nYour Name'}
            value={body}
            onChangeText={setBody}
            multiline
            editable={!loading}
            style={{ minHeight: 200 }}
          />
          <Button
            title={savedFlag ? 'Saved ✓' : 'Save template'}
            onPress={onSave}
            loading={saving}
            disabled={loading}
          />
        </Card>

        <Card>
          <Text style={typography.heading}>Resume</Text>
          {resumeName ? (
            <View style={styles.resumeRow}>
              <Ionicons name="document-text" size={28} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resumeName} numberOfLines={1}>{resumeName}</Text>
                <Badge tone="info" label="Attached" />
              </View>
            </View>
          ) : (
            <Text style={typography.muted}>No resume attached. Upload a PDF or DOCX.</Text>
          )}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              title={resumeName ? 'Replace' : 'Upload'}
              onPress={onPickResume}
              loading={uploading}
              variant={resumeName ? 'secondary' : 'primary'}
              style={{ flex: 1 }}
            />
            {resumeName ? (
              <Button title="Remove" variant="danger" onPress={onRemoveResume} style={{ flex: 1 }} />
            ) : null}
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  resumeRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  resumeName: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 4 },
});
