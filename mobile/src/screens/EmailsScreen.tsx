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
import { TextField } from '../components/TextField';
import {
  listEmails,
  addEmail,
  deleteEmail,
  resetEmail,
  type EmailRow,
} from '../lib/storage';
import { colors, radius, spacing, typography } from '../theme';

type Filter = 'all' | 'pending' | 'sent' | 'failed';

export function EmailsScreen() {
  const [emails, setEmails] = useState<EmailRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [emailError, setEmailError] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const list = await listEmails(filter === 'all' ? undefined : filter);
    setEmails(list);
    setLoading(false);
    setRefreshing(false);
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onAdd = async () => {
    setEmailError('');
    const trimmed = email.trim();
    if (!trimmed) { setEmailError('Email is required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) { setEmailError('Invalid email format'); return; }
    setAdding(true);
    try {
      await addEmail({ email: trimmed, company: company.trim(), role: role.trim() });
      setEmail(''); setCompany(''); setRole('');
      load();
    } catch (e: any) {
      setEmailError(e?.message || 'Could not add');
    } finally {
      setAdding(false);
    }
  };

  const onDelete = (row: EmailRow) => {
    Alert.alert('Delete entry?', `${row.email} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => { await deleteEmail(row.id); load(); },
      },
    ]);
  };

  const onReset = (row: EmailRow) => {
    Alert.alert('Resend?', `${row.email} will be queued again for the next send.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', onPress: async () => { await resetEmail(row.id); load(); } },
    ]);
  };

  const renderItem = ({ item }: { item: EmailRow }) => (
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
        <Badge tone={item.status} label={item.status} />
      </View>
      <Text style={styles.metaText}>
        Added {new Date(item.created_at).toLocaleDateString()}
        {item.sent_at ? `  ·  Sent ${new Date(item.sent_at).toLocaleDateString()}` : ''}
      </Text>
      <View style={styles.rowActions}>
        {item.status !== 'pending' ? (
          <Button title="Resend" variant="secondary" onPress={() => onReset(item)} style={{ flex: 1 }} />
        ) : null}
        <Button title="Delete" variant="danger" onPress={() => onDelete(item)} style={{ flex: 1 }} />
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={emails}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListHeaderComponent={
          <View style={{ gap: spacing.lg }}>
            <View>
              <Text style={typography.title}>Emails</Text>
              <Text style={typography.muted}>Add company addresses to queue for the next send.</Text>
            </View>

            <Card>
              <Text style={typography.heading}>Add new</Text>
              <TextField
                label="Email"
                placeholder="hr@company.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                error={emailError}
              />
              <TextField
                label="Company (optional)"
                placeholder="Acme Inc"
                value={company}
                onChangeText={setCompany}
              />
              <TextField
                label="Role (optional)"
                placeholder="Backend Engineer"
                value={role}
                onChangeText={setRole}
              />
              <Button title="Add to queue" onPress={onAdd} loading={adding} />
            </Card>

            <View style={styles.filterRow}>
              {(['all', 'pending', 'sent', 'failed'] as Filter[]).map((f) => (
                <FilterChip key={f} active={filter === f} label={f.toUpperCase()} onPress={() => setFilter(f)} />
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyWrap}><ActivityIndicator color={colors.primary} /></View>
          ) : (
            <View style={styles.emptyWrap}>
              <Text style={typography.muted}>No emails {filter !== 'all' ? `with status "${filter}"` : 'yet'}.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

function FilterChip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Text onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  row: { gap: spacing.sm },
  rowHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  emailText: { fontSize: 15, fontWeight: '600', color: colors.text },
  metaText: { fontSize: 12, color: colors.muted },
  rowActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  filterRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    overflow: 'hidden',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary, color: '#fff' },
  emptyWrap: { paddingVertical: spacing.xxl, alignItems: 'center' },
});
