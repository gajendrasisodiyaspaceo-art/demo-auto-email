import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { listHistory, clearHistory, type HistoryRow } from '../lib/storage';
import { sendPending } from '../lib/api';
import { colors, spacing, typography } from '../theme';

export function HistoryScreen() {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const list = await listHistory();
    setRows(list);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRunNow = () => {
    Alert.alert(
      'Send now?',
      'All Pending emails will be sent immediately via Gmail.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setRunning(true);
            try {
              const res = await sendPending();
              const sent = res.results.filter(r => r.status === 'sent').length;
              const failed = res.results.filter(r => r.status === 'failed').length;
              if (res.processed === 0) {
                Alert.alert('Nothing to send', 'No pending emails in the queue.');
              } else {
                Alert.alert('Done', `Sent: ${sent}  Failed: ${failed}`);
              }
              load();
            } catch (e: any) {
              Alert.alert('Failed', e?.message || 'Could not send');
            } finally {
              setRunning(false);
            }
          },
        },
      ],
    );
  };

  const onClear = () => {
    Alert.alert('Clear history?', 'All log entries will be deleted. Queue is not affected.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear', style: 'destructive',
        onPress: async () => { await clearHistory(); load(); },
      },
    ]);
  };

  const renderItem = ({ item }: { item: HistoryRow }) => (
    <Card style={styles.row}>
      <View style={styles.rowHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.emailText}>{item.email}</Text>
          {(item.company || item.role) ? (
            <Text style={typography.muted}>
              {[item.company, item.role].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
        <View style={{ gap: 4, alignItems: 'flex-end' }}>
          <Badge tone={item.status === 'sent' ? 'sent' : 'failed'} label={item.status} />
          {item.mode === 'dry_run' ? <Badge tone="dry_run" label="dry run" /> : null}
        </View>
      </View>
      <Text style={styles.metaText}>{new Date(item.sent_at).toLocaleString()}</Text>
      {item.error_message ? (
        <Text style={styles.errorText}>{item.error_message}</Text>
      ) : null}
    </Card>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListHeaderComponent={
          <View style={{ gap: spacing.lg }}>
            <View>
              <Text style={typography.title}>History</Text>
              <Text style={typography.muted}>Send log — latest 200 entries.</Text>
            </View>

            <Card>
              <Text style={typography.heading}>Send now</Text>
              <Text style={typography.muted}>
                Tap to send all pending emails immediately — no need to wait for the daily time.
              </Text>
              <Button title="Send pending now" onPress={onRunNow} loading={running} />
            </Card>

            {rows.length > 0 ? (
              <Button title="Clear history" variant="secondary" onPress={onClear} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyWrap}><ActivityIndicator color={colors.primary} /></View>
          ) : (
            <View style={styles.emptyWrap}>
              <Text style={typography.muted}>No history yet — tap "Send pending now" to test.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  row: { gap: spacing.xs },
  rowHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  emailText: { fontSize: 15, fontWeight: '600', color: colors.text },
  metaText: { fontSize: 12, color: colors.muted },
  errorText: { fontSize: 12, color: colors.error, marginTop: spacing.xs },
  emptyWrap: { paddingVertical: spacing.xxl, alignItems: 'center' },
});
